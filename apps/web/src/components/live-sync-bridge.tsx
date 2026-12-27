"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAuthStore } from "@/stores/auth-store";
import { STORAGE_KEYS, importStoreSnapshot } from "@/lib/local-store";

const SESSION_ID_KEY = "nexora_live_session_id";
const LOGIN_AT_KEY = "nexora_live_login_at";

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = sessionStorage.getItem(SESSION_ID_KEY);
  if (!id) {
    id = `sess-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    sessionStorage.setItem(SESSION_ID_KEY, id);
    sessionStorage.setItem(LOGIN_AT_KEY, new Date().toISOString());
  }
  return id;
}

export function LiveSyncBridge() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const pathname = usePathname();
  const router = useRouter();
  const lastUpdatedAtRef = useRef<string>("");

  // Pull latest storeData, staffUsers, roles, tenants & enabledModules from server
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    let stopped = false;

    const pullSync = async () => {
      if (stopped || (typeof navigator !== "undefined" && !navigator.onLine)) return;
      try {
        const res = await fetch("/api/sync-access", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          success?: boolean;
          data?: {
            tenants?: any[];
            staffUsers?: any[];
            roles?: any[];
            superAdmins?: any[];
            enabledModules?: Record<string, boolean> | null;
            storeData?: Record<string, string> | null;
            activeSessions?: any[];
            updatedAt?: string;
          };
        };
        const data = json?.data;
        if (!data) return;

        if (data.updatedAt && data.updatedAt !== lastUpdatedAtRef.current) {
          lastUpdatedAtRef.current = data.updatedAt;

          if (data.storeData) {
            importStoreSnapshot(data.storeData);
          }
          if (Array.isArray(data.superAdmins) && data.superAdmins.length > 0) {
            localStorage.setItem(STORAGE_KEYS.SUPER_ADMINS, JSON.stringify(data.superAdmins));
          }
          if (Array.isArray(data.tenants) && data.tenants.length > 0) {
            localStorage.setItem(STORAGE_KEYS.ADMIN_TENANTS, JSON.stringify(data.tenants));
          }
          if (Array.isArray(data.roles) && data.roles.length > 0) {
            localStorage.setItem(STORAGE_KEYS.TEAM_ROLES, JSON.stringify(data.roles));
          }
          if (Array.isArray(data.staffUsers) && data.staffUsers.length > 0) {
            localStorage.setItem(STORAGE_KEYS.TEAM_USERS, JSON.stringify(data.staffUsers));

            // If logged in as a staff user, apply latest allowedModules & status from server
            if (!user.isSuperAdmin && !user.roles?.includes("OWNER")) {
              const matchedStaff = data.staffUsers.find(
                (u: any) =>
                  u.email?.trim().toLowerCase() === user.email?.trim().toLowerCase()
              );
              if (matchedStaff) {
                if (matchedStaff.status === "SUSPENDED") {
                  toast.error("Your staff access was suspended by Admin.");
                  clearAuth();
                  router.push("/login");
                  return;
                }
                if (matchedStaff.allowedModules) {
                  localStorage.setItem(
                    "nexora_enabled_modules",
                    JSON.stringify(matchedStaff.allowedModules)
                  );
                }
                const nextPerms = Array.from(
                  new Set([
                    ...(matchedStaff.allowedModules?.pos ? ["orders:create", "orders:read"] : []),
                    ...(matchedStaff.allowedModules?.kds ? ["kds:bump"] : []),
                    ...(matchedStaff.allowedModules?.inventory ? ["inventory:read", "inventory:adjust"] : []),
                    ...(matchedStaff.allowedModules?.accounting ? ["accounting:read", "accounting:write"] : []),
                    ...(matchedStaff.allowedModules?.reports ? ["reports:export"] : []),
                    ...(matchedStaff.allowedModules?.settings ? ["settings:manage"] : []),
                  ])
                );
                if (nextPerms.length > 0) {
                  useAuthStore.setState((state) =>
                    state.user
                      ? {
                          user: {
                            ...state.user,
                            permissions: nextPerms,
                            roles: [matchedStaff.roleName || state.user.roles?.[0] || "STAFF"],
                          },
                        }
                      : state
                  );
                }
              }
            }
          } else if (data.enabledModules && !user.isSuperAdmin) {
            localStorage.setItem("nexora_enabled_modules", JSON.stringify(data.enabledModules));
          }

          window.dispatchEvent(new Event("nexora-business-profile-updated"));
          window.dispatchEvent(new CustomEvent("nexora-live-sync", { detail: data }));
          window.dispatchEvent(new Event("nexora-inventory-updated"));
          window.dispatchEvent(new Event("nexora-activity-logged"));
          window.dispatchEvent(new Event("nexora-orders-updated"));
        }
      } catch {
        // Ignore transient network errors
      }
    };

    void pullSync();
    const timer = setInterval(pullSync, 8000);
    const onFocus = () => void pullSync();
    window.addEventListener("focus", onFocus);

    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [isAuthenticated, user, clearAuth, router]);

  // Send active user presence heartbeat so Super Admin sees who is logged in and what page they use
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    const sendHeartbeat = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      const sessionId = getOrCreateSessionId();
      const loginAt = sessionStorage.getItem(LOGIN_AT_KEY) || new Date().toISOString();
      const isMobile =
        typeof window !== "undefined" &&
        (window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));

      void fetch("/api/sync-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          heartbeat: {
            sessionId,
            userName: user.name || "User",
            userEmail: user.email || "user@nexorapos.com",
            userRole:
              (Array.isArray(user.roles) && user.roles[0]) ||
              (user.isSuperAdmin ? "SUPER_ADMIN" : "STAFF"),
            isSuperAdmin: Boolean(user.isSuperAdmin),
            currentPage: pathname || "/dashboard",
            deviceType: isMobile ? "Mobile" : "Desktop",
            loginAt,
            lastSeenAt: new Date().toISOString(),
          },
        }),
      }).catch(() => {});
    };

    sendHeartbeat();
    const timer = setInterval(sendHeartbeat, 12000);
    return () => clearInterval(timer);
  }, [isAuthenticated, user, pathname]);

  return null;
}

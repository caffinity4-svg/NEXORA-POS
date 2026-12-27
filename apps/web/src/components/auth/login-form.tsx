"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { LoginSchema } from "@nexora/validators";
import type { UserProfile } from "@nexora/shared";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import {
  STORAGE_KEYS,
  getBusinessProfile,
  saveBusinessProfile,
  getSubscriptionState,
  saveSubscriptionState,
  getSuperAdmins,
  logStaffActivity,
  importStoreSnapshot,
} from "@/lib/local-store";

interface LoginResponse {
  success: boolean;
  data: { accessToken: string; user: UserProfile };
}

export function LoginForm() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get("provision");
      if (!raw) return;
      const json = decodeURIComponent(escape(atob(raw)));
      const payload = JSON.parse(json) as {
        type: "tenant" | "staff";
        record: Record<string, any>;
        roles?: any[];
        enabledModules?: Record<string, boolean> | null;
        storeData?: Record<string, string> | null;
      };
      if (payload?.storeData) {
        importStoreSnapshot(payload.storeData);
      }
      if (Array.isArray(payload?.roles) && payload.roles.length > 0) {
        localStorage.setItem(STORAGE_KEYS.TEAM_ROLES, JSON.stringify(payload.roles));
      }
      if (payload?.enabledModules) {
        localStorage.setItem("nexora_enabled_modules", JSON.stringify(payload.enabledModules));
      }
      if (payload?.type === "tenant" && payload.record?.id) {
        const existingRaw = localStorage.getItem(STORAGE_KEYS.ADMIN_TENANTS);
        const list = existingRaw ? (JSON.parse(existingRaw) as any[]) : [];
        const idx = list.findIndex((t) => t.id === payload.record.id);
        if (idx >= 0) list[idx] = { ...list[idx], ...payload.record };
        else list.unshift(payload.record);
        localStorage.setItem(STORAGE_KEYS.ADMIN_TENANTS, JSON.stringify(list));
        if (payload.record.modules) {
          localStorage.setItem("nexora_enabled_modules", JSON.stringify(payload.record.modules));
        }
        setForm((f) => ({
          ...f,
          email: payload.record.loginUserId || payload.record.ownerEmail || "",
        }));
        toast.success("Account synced to this device! Enter your password to sign in.");
      } else if (payload?.type === "staff" && payload.record?.id) {
        const existingRaw = localStorage.getItem(STORAGE_KEYS.TEAM_USERS);
        const list = existingRaw ? (JSON.parse(existingRaw) as any[]) : [];
        const idx = list.findIndex((u) => u.id === payload.record.id);
        if (idx >= 0) list[idx] = { ...list[idx], ...payload.record };
        else list.unshift(payload.record);
        localStorage.setItem(STORAGE_KEYS.TEAM_USERS, JSON.stringify(list));
        if (payload.record.allowedModules) {
          localStorage.setItem(
            "nexora_enabled_modules",
            JSON.stringify(payload.record.allowedModules)
          );
        }
        setForm((f) => ({ ...f, email: payload.record.email || "" }));
        toast.success("Staff access synced to this device! Enter your password to sign in.");
      }
    } catch {
      // Ignore malformed provision query
    }
  }, []);

  const mutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const { data: res } = await api.post<LoginResponse>("/api/v1/auth/login", data);
      return res;
    },
    onSuccess: (data) => {
      setAuth(data.data.user, data.data.accessToken);
      toast.success(`Welcome back, ${data.data.user.name}!`);
      router.push("/dashboard");
    },
    onError: () => {
      toast.error(
        "Invalid User ID/password, or account was created on another browser. Use the Access Link from Super Admin / Team."
      );
    },
  });

  const resolveStaffPermissions = (roleName: string): string[] => {
    const normalized = roleName.trim().toLowerCase();
    if (normalized === "owner / executive admin" || normalized === "super_admin") {
      return ["*:*"];
    }
    try {
      const rawRoles = localStorage.getItem(STORAGE_KEYS.TEAM_ROLES);
      if (rawRoles) {
        const roles = JSON.parse(rawRoles) as Array<{
          name: string;
          permissions?: Array<{ permission: { resource: string; action: string } }>;
        }>;
        const matchedRole = roles.find((r) => r.name.trim().toLowerCase() === normalized);
        if (matchedRole?.permissions?.length) {
          return matchedRole.permissions.map(
            (p) => `${p.permission.resource}:${p.permission.action}`
          );
        }
      }
    } catch {}
    if (normalized.includes("manager")) {
      return [
        "orders:create",
        "orders:read",
        "orders:refund",
        "inventory:read",
        "inventory:adjust",
        "accounting:read",
        "accounting:write",
        "reports:export",
        "kds:bump",
      ];
    }
    if (normalized.includes("cashier")) {
      return ["orders:create", "orders:read", "orders:refund"];
    }
    if (normalized.includes("kitchen") || normalized.includes("barista")) {
      return ["orders:read", "kds:bump"];
    }
    return ["orders:read"];
  };

  const tryLocalLogin = (identifier: string, pwd: string): "matched" | "bad_password" | "not_found" => {
    // Super Admin login (supports all Super Admin Gmails/passwords managed in /admin)
    const superAdmins = getSuperAdmins();
    const matchedAdminById = superAdmins.find(
      (sa) => sa.email.trim().toLowerCase() === identifier
    );
    if (matchedAdminById) {
      if (matchedAdminById.password.trim() !== pwd) {
        setErrors({ password: "Incorrect password for Super Admin account" });
        toast.error("Incorrect password for Super Admin account");
        return "bad_password";
      }
      const matchedAdmin = matchedAdminById;
      const superUser: UserProfile = {
        id: matchedAdmin.id,
        email: matchedAdmin.email,
        name: matchedAdmin.name || "NEXORA Super Admin",
        isSuperAdmin: true,
        permissions: ["*:*"],
        roles: ["SUPER_ADMIN"],
      };
      setAuth(superUser, `nexora-super-admin-${Date.now()}`);
      try {
        localStorage.removeItem("nexora_enabled_modules");
      } catch {}
      toast.success(`Welcome, ${matchedAdmin.name}!`);
      router.push("/admin");
      return "matched";
    }

    // Check Super-Admin provisioned client accounts in localStorage first
    try {
      const rawTenants = localStorage.getItem(STORAGE_KEYS.ADMIN_TENANTS);
      if (rawTenants) {
        const tenants = JSON.parse(rawTenants) as Array<{
          id: string;
          name: string;
          slug: string;
          ownerName: string;
          ownerPhone?: string;
          ownerEmail: string;
          loginUserId?: string;
          loginPassword?: string;
          industryMode?: string;
          planName?: string;
          monthlyFee?: number;
          status: string;
          nextBillingDate?: string;
          lastPaidDate?: string;
          modules?: { pos?: boolean; kds?: boolean; inventory?: boolean; accounting?: boolean; aiAdvisor?: boolean };
        }>;
        const matchedById = tenants.find(
          (t) =>
            t.loginUserId?.trim().toLowerCase() === identifier ||
            t.ownerEmail?.trim().toLowerCase() === identifier ||
            t.slug?.trim().toLowerCase() === identifier
        );
        if (matchedById) {
          if ((matchedById.loginPassword || "").trim() !== pwd) {
            setErrors({ password: "Incorrect password for this User ID" });
            toast.error("Incorrect password for this User ID");
            return "bad_password";
          }
          const matched = matchedById;
          if (matched.status === "SUSPENDED") {
            toast.error("Account suspended. Please contact platform administrator.");
            return "bad_password";
          }
          const clientUser: UserProfile = {
            id: `owner-${matched.id}`,
            email: matched.loginUserId || matched.ownerEmail,
            name: matched.ownerName || matched.name,
            isSuperAdmin: false,
            permissions: ["*:*"],
            roles: ["OWNER"],
            tenant: {
              id: matched.id,
              name: matched.name,
              slug: matched.slug,
              industryMode: (matched.industryMode as any) || "RESTAURANT",
              currency: "BDT",
              currencySymbol: "৳",
              language: "en",
              timezone: "Asia/Dhaka",
            },
          };
          setAuth(clientUser, `nexora-client-${matched.id}-${Date.now()}`);
          try {
            if (matched.modules) {
              localStorage.setItem("nexora_enabled_modules", JSON.stringify(matched.modules));
            } else {
              localStorage.removeItem("nexora_enabled_modules");
            }
          } catch {}
          saveBusinessProfile({
            name: matched.name,
            phone: matched.ownerPhone || "",
            address: "",
            industryMode: matched.industryMode || "RESTAURANT",
          });
          const currentSub = getSubscriptionState();
          saveSubscriptionState({
            ...currentSub,
            planName: matched.planName || currentSub.planName,
            monthlyFee: matched.monthlyFee ?? currentSub.monthlyFee,
            status: "ACTIVE",
            expiresAt: matched.nextBillingDate
              ? new Date(matched.nextBillingDate).toISOString()
              : currentSub.expiresAt,
            lastPaymentDate:
              matched.lastPaidDate && matched.lastPaidDate !== "—"
                ? new Date(matched.lastPaidDate).toISOString()
                : currentSub.lastPaymentDate,
          });
          toast.success(`Welcome, ${matched.ownerName || matched.name}!`);
          router.push("/dashboard");
          return "matched";
        }
      }

      // Check Team / Staff accounts created in /settings/team
      const rawStaff = localStorage.getItem(STORAGE_KEYS.TEAM_USERS);
      if (rawStaff) {
        const staffList = JSON.parse(rawStaff) as Array<{
          id: string;
          name: string;
          email: string;
          phone?: string;
          status: string;
          roleName: string;
          password?: string;
          allowedModules?: Record<string, boolean>;
          tenantId?: string;
          tenantName?: string;
          createdByEmail?: string;
        }>;
        const matchedStaffById = staffList.find(
          (u) => u.email?.trim().toLowerCase() === identifier
        );
        if (matchedStaffById) {
          if ((matchedStaffById.password || "").trim() !== pwd) {
            setErrors({ password: "Incorrect password for this Staff ID" });
            toast.error("Incorrect password for this Staff ID");
            return "bad_password";
          }
          const matchedStaff = matchedStaffById;
          if (matchedStaff.status === "SUSPENDED") {
            toast.error("Staff account suspended. Contact your store owner.");
            return "bad_password";
          }

          // Resolve parent business / tenant info from ADMIN_TENANTS or businessProfile
          let parentTenant: any = null;
          try {
            const rawTenants = localStorage.getItem(STORAGE_KEYS.ADMIN_TENANTS);
            if (rawTenants) {
              const allTenants = JSON.parse(rawTenants) as any[];
              parentTenant =
                allTenants.find(
                  (t) =>
                    (matchedStaff.tenantId && t.id === matchedStaff.tenantId) ||
                    (matchedStaff.createdByEmail &&
                      (t.loginUserId?.toLowerCase() === matchedStaff.createdByEmail.toLowerCase() ||
                        t.ownerEmail?.toLowerCase() === matchedStaff.createdByEmail.toLowerCase())) ||
                    (matchedStaff.tenantName &&
                      t.name?.toLowerCase() === matchedStaff.tenantName.toLowerCase())
                ) || null;
            }
          } catch {}

          // Combine parent tenant modules and staff-specific allowedModules
          const parentMods = parentTenant?.modules as Record<string, boolean> | undefined;
          const staffMods = matchedStaff.allowedModules;
          let effectiveModules: Record<string, boolean> | null = null;
          if (parentMods || staffMods) {
            const keys = new Set([
              ...Object.keys(parentMods || {}),
              ...Object.keys(staffMods || {}),
            ]);
            effectiveModules = {};
            for (const k of keys) {
              const pAllowed = parentMods ? parentMods[k] !== false : true;
              const sAllowed = staffMods ? staffMods[k] !== false : true;
              effectiveModules[k] = pAllowed && sAllowed;
            }
          }

          let resolvedPerms = resolveStaffPermissions(matchedStaff.roleName);
          if (effectiveModules) {
            resolvedPerms = Array.from(
              new Set([
                ...(effectiveModules.pos ? ["orders:create", "orders:read"] : []),
                ...(effectiveModules.kds ? ["kds:bump"] : []),
                ...(effectiveModules.inventory ? ["inventory:read", "inventory:adjust"] : []),
                ...(effectiveModules.accounting ? ["accounting:read", "accounting:write"] : []),
                ...(effectiveModules.reports ? ["reports:export"] : []),
                ...(effectiveModules.settings ? ["settings:manage"] : []),
                ...resolvedPerms.filter((perm) => {
                  if (perm === "*:*") return false;
                  if (perm.startsWith("orders:") && effectiveModules?.pos === false && effectiveModules?.orders === false) return false;
                  if (perm.startsWith("kds:") && effectiveModules?.kds === false) return false;
                  if (perm.startsWith("inventory:") && effectiveModules?.inventory === false) return false;
                  if (perm.startsWith("accounting:") && effectiveModules?.accounting === false) return false;
                  if (perm.startsWith("reports:") && effectiveModules?.reports === false) return false;
                  if (perm.startsWith("settings:") && effectiveModules?.settings === false) return false;
                  return true;
                }),
              ])
            );
            try {
              localStorage.setItem(
                "nexora_enabled_modules",
                JSON.stringify(effectiveModules)
              );
            } catch {}
          } else {
            try {
              localStorage.removeItem("nexora_enabled_modules");
            } catch {}
          }

          const currentProfile = getBusinessProfile();
          const resolvedBizName =
            parentTenant?.name || matchedStaff.tenantName || currentProfile?.name || "NEXORA POS";
          saveBusinessProfile({
            name: resolvedBizName,
            phone: parentTenant?.ownerPhone || currentProfile?.phone || "",
            address: currentProfile?.address || "",
            industryMode: parentTenant?.industryMode || currentProfile?.industryMode || "RESTAURANT",
          });
          window.dispatchEvent(new Event("nexora-business-profile-updated"));

          const staffUser: UserProfile = {
            id: matchedStaff.id,
            email: matchedStaff.email,
            name: matchedStaff.name,
            isSuperAdmin: false,
            permissions: resolvedPerms,
            roles: [matchedStaff.roleName],
            tenant: {
              id: parentTenant?.id || matchedStaff.tenantId || "default",
              name: resolvedBizName,
              slug: parentTenant?.slug || "store",
              industryMode: (parentTenant?.industryMode as any) || "RESTAURANT",
              currency: "BDT",
              currencySymbol: "৳",
              language: "en",
              timezone: "Asia/Dhaka",
            },
          };
          setAuth(staffUser, `nexora-staff-${matchedStaff.id}-${Date.now()}`);
          logStaffActivity({
            actorName: matchedStaff.name,
            actorEmail: matchedStaff.email,
            actorRole: matchedStaff.roleName,
            action: "LOGIN",
            details: `Signed in as ${matchedStaff.roleName}`,
          });
          toast.success(`Welcome, ${matchedStaff.name} (${matchedStaff.roleName})!`);
          router.push("/dashboard");
          return "matched";
        }
      }
    } catch {
      // Fall through
    }
    return "not_found";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const identifier = form.email.trim().toLowerCase();
    const pwd = form.password.trim();

    if (!identifier) {
      setErrors({ email: "User ID or email is required" });
      return;
    }
    if (!pwd) {
      setErrors({ password: "Password is required" });
      return;
    }

    // Sync latest tenants, staff, roles, enabledModules & storeData (including Factory Reset) from server
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const res = await fetch("/api/sync-access", { cache: "no-store", signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          success?: boolean;
          data?: {
            tenants?: any[];
            staffUsers?: any[];
            roles?: any[];
            superAdmins?: any[];
            enabledModules?: Record<string, boolean> | null;
            storeData?: Record<string, string> | null;
          };
        };
        const synced = json?.data;
        if (synced) {
          if (synced.storeData) {
            importStoreSnapshot(synced.storeData);
          }
          if (Array.isArray(synced.superAdmins) && synced.superAdmins.length > 0) {
            localStorage.setItem(STORAGE_KEYS.SUPER_ADMINS, JSON.stringify(synced.superAdmins));
          }
          if (Array.isArray(synced.tenants) && synced.tenants.length > 0) {
            localStorage.setItem(STORAGE_KEYS.ADMIN_TENANTS, JSON.stringify(synced.tenants));
          }
          if (Array.isArray(synced.staffUsers) && synced.staffUsers.length > 0) {
            localStorage.setItem(STORAGE_KEYS.TEAM_USERS, JSON.stringify(synced.staffUsers));
          }
          if (Array.isArray(synced.roles) && synced.roles.length > 0) {
            localStorage.setItem(STORAGE_KEYS.TEAM_ROLES, JSON.stringify(synced.roles));
          }
          if (synced.enabledModules) {
            localStorage.setItem("nexora_enabled_modules", JSON.stringify(synced.enabledModules));
          }
        }
      }
    } catch {
      // Offline or unreachable — fall back to local cache
    }

    const attempt = tryLocalLogin(identifier, pwd);
    if (attempt === "matched" || attempt === "bad_password") {
      return;
    }

    const result = LoginSchema.safeParse(form);
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        const key = err.path[0] as string;
        errs[key] = err.message;
      });
      setErrors(errs);
      return;
    }
    mutation.mutate(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
          User ID or Email
        </label>
        <input
          type="text"
          autoComplete="username"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          className={cn(
            "w-full px-4 py-3 rounded-lg border bg-white dark:bg-navy-900 text-navy-900 dark:text-white",
            "focus:outline-none focus:ring-2 focus:ring-gold-500 transition-all",
            errors.email
              ? "border-red-400 dark:border-red-500"
              : "border-gray-200 dark:border-navy-600"
          )}
          placeholder="owner@mybusiness.com or client-slug"
        />
        {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
          Password
        </label>
        <input
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          className={cn(
            "w-full px-4 py-3 rounded-lg border bg-white dark:bg-navy-900 text-navy-900 dark:text-white",
            "focus:outline-none focus:ring-2 focus:ring-gold-500 transition-all",
            errors.password
              ? "border-red-400 dark:border-red-500"
              : "border-gray-200 dark:border-navy-600"
          )}
          placeholder="••••••••"
        />
        {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}
      </div>

      <div className="flex items-center justify-end">
        <a href="/forgot-password" className="text-xs text-gold-500 hover:text-gold-400 transition-colors">
          Forgot password?
        </a>
      </div>

      <button
        type="submit"
        disabled={mutation.isPending}
        className={cn(
          "w-full py-3 px-6 rounded-lg font-semibold text-sm transition-all duration-200",
          "bg-gold-500 hover:bg-gold-400 text-navy-900",
          "disabled:opacity-60 disabled:cursor-not-allowed",
          "focus:outline-none focus:ring-2 focus:ring-gold-500 focus:ring-offset-2"
        )}
      >
        {mutation.isPending ? "Signing in..." : "Sign in"}
      </button>

      <p className="text-center text-sm text-gray-500 dark:text-navy-400 pt-2">
        New business?{" "}
        <a href="/register" className="text-gold-500 hover:text-gold-400 font-medium transition-colors">
          Start free trial
        </a>
      </p>
    </form>
  );
}

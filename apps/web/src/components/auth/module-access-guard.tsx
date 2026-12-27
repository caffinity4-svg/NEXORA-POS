"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";

function isRouteAllowed(
  pathname: string,
  enabledModules: Record<string, boolean> | null,
  permissions: string[]
): boolean {
  if (pathname === "/dashboard" || pathname === "/sync") return true;

  if (enabledModules) {
    if (pathname.startsWith("/pos") && enabledModules.pos === false) return false;
    if ((pathname.startsWith("/kds") || pathname.startsWith("/bds")) && enabledModules.kds === false) return false;
    if (pathname.startsWith("/tables") && enabledModules.tables === false) return false;
    if (pathname.startsWith("/orders") && enabledModules.orders === false) return false;
    if (pathname.startsWith("/products") && enabledModules.products === false) return false;
    if (pathname.startsWith("/inventory") && enabledModules.inventory === false) return false;
    if (pathname.startsWith("/customers") && enabledModules.customers === false) return false;
    if (pathname.startsWith("/employees") && enabledModules.employees === false) return false;
    if (pathname.startsWith("/accounting") && enabledModules.accounting === false) return false;
    if (pathname.startsWith("/reports") && enabledModules.reports === false) return false;
    if (pathname.startsWith("/ai") && enabledModules.aiAdvisor === false) return false;
    if (pathname.startsWith("/settings") && enabledModules.settings === false) return false;
  }

  if (permissions.length === 0 || permissions.includes("*:*")) return true;
  const hasAny = (...keys: string[]) => keys.some((k) => permissions.includes(k));
  if (pathname.startsWith("/pos")) return hasAny("orders:create");
  if (pathname.startsWith("/tables")) return hasAny("orders:create", "orders:read");
  if (pathname.startsWith("/kds") || pathname.startsWith("/bds")) return hasAny("kds:bump");
  if (pathname.startsWith("/orders")) return hasAny("orders:read", "orders:create", "orders:refund");
  if (pathname.startsWith("/products")) return hasAny("inventory:read", "inventory:adjust", "orders:create");
  if (pathname.startsWith("/inventory")) return hasAny("inventory:read", "inventory:adjust");
  if (pathname.startsWith("/customers")) return hasAny("orders:read", "orders:create");
  if (pathname.startsWith("/employees")) return hasAny("settings:manage");
  if (pathname.startsWith("/accounting")) return hasAny("accounting:read", "accounting:write");
  if (pathname.startsWith("/reports")) return hasAny("reports:export", "accounting:read");
  if (pathname.startsWith("/ai")) return hasAny("reports:export", "accounting:read", "settings:manage");
  if (pathname.startsWith("/settings")) return hasAny("settings:manage");
  return true;
}

export function ModuleAccessGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const language = useAuthStore((s) => s.language);
  const isBn = language === "bn";
  const [enabledModules, setEnabledModules] = useState<Record<string, boolean> | null>(null);

  useEffect(() => {
    const loadMods = () => {
      try {
        const raw = localStorage.getItem("nexora_enabled_modules");
        setEnabledModules(raw ? JSON.parse(raw) : null);
      } catch {
        setEnabledModules(null);
      }
    };
    loadMods();
    window.addEventListener("nexora-live-sync", loadMods);
    window.addEventListener("storage", loadMods);
    return () => {
      window.removeEventListener("nexora-live-sync", loadMods);
      window.removeEventListener("storage", loadMods);
    };
  }, []);

  if (!user || user.isSuperAdmin) {
    return <>{children}</>;
  }

  const allowed = isRouteAllowed(pathname || "/dashboard", enabledModules, user.permissions || []);
  if (!allowed) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-navy-800 border border-red-200 dark:border-red-900/40 rounded-2xl p-6 text-center space-y-4 shadow-card">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">
            {isBn ? "এই সেকশনের অ্যাক্সেস নেই" : "Access Restricted by Admin"}
          </h2>
          <p className="text-xs text-gray-500 dark:text-navy-300 leading-relaxed">
            {isBn
              ? "সুপার অ্যাডমিন বা স্টোর ওনার আপনার আইডিতে এই মডিউলটির অ্যাক্সেস দেননি। অনুমোদিত সেকশনে ফিরে যান।"
              : "Your account does not have permission to open this module. Please return to your authorized workspace."}
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow"
          >
            <ArrowLeft className="w-4 h-4" />
            {isBn ? "ড্যাশবোর্ডে ফিরুন" : "Back to Dashboard"}
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

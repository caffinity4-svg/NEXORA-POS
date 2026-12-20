"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Monitor,
  ClipboardList,
  Package,
  Warehouse,
  Users,
  UserCheck,
  Landmark,
  BarChart3,
  ShieldCheck,
  Settings,
  UtensilsCrossed,
  ChefHat,
  Coffee,
  RefreshCw,
  Sparkles,
  CreditCard,
  Shield,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { useTranslations } from "@/lib/i18n";

export function OwnerSidebar() {
  const pathname = usePathname();
  const language = useAuthStore((s) => s.language);
  const user = useAuthStore((s) => s.user);
  const t = useTranslations(language);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [enabledModules, setEnabledModules] = useState<Record<string, boolean> | null>(null);

  useEffect(() => {
    const loadModules = () => {
      try {
        const raw = localStorage.getItem("nexora_enabled_modules");
        setEnabledModules(raw ? JSON.parse(raw) : null);
      } catch {}
    };
    loadModules();
    const toggle = () => setMobileOpen((prev) => !prev);
    window.addEventListener("nexora-toggle-mobile-nav", toggle);
    window.addEventListener("nexora-live-sync", loadModules);
    return () => {
      window.removeEventListener("nexora-toggle-mobile-nav", toggle);
      window.removeEventListener("nexora-live-sync", loadModules);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const nav = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/pos", label: t.nav.pos, icon: Monitor },
    { href: "/tables", label: "Tables", icon: UtensilsCrossed },
    { href: "/kds", label: "Kitchen (KDS)", icon: ChefHat },
    { href: "/bds", label: "Barista (BDS)", icon: Coffee },
    { href: "/orders", label: t.nav.orders, icon: ClipboardList },
    { href: "/products", label: t.nav.products, icon: Package },
    { href: "/inventory", label: t.nav.inventory, icon: Warehouse },
    { href: "/customers", label: t.nav.customers, icon: Users },
    { href: "/employees", label: t.nav.employees, icon: UserCheck },
    { href: "/accounting", label: t.nav.accounting, icon: Landmark },
    { href: "/reports", label: t.nav.reports, icon: BarChart3 },
    { href: "/ai", label: "AI Advisor", icon: Sparkles },
    { href: "/sync", label: "Offline Sync", icon: RefreshCw },
    { href: "/settings/team", label: t.nav.team, icon: ShieldCheck },
    { href: "/settings/billing", label: "Billing & Plan", icon: CreditCard },
    { href: "/settings", label: t.nav.settings, icon: Settings },
    ...(user?.isSuperAdmin ? [{ href: "/admin", label: "Super Admin", icon: Shield }] : []),
  ].filter((item) => {
    if (user?.isSuperAdmin) return true;
    if (enabledModules) {
      if (item.href === "/pos" && enabledModules.pos === false) return false;
      if ((item.href === "/kds" || item.href === "/bds") && enabledModules.kds === false) return false;
      if (item.href === "/tables" && enabledModules.tables === false) return false;
      if (item.href === "/orders" && enabledModules.orders === false) return false;
      if (item.href === "/products" && enabledModules.products === false) return false;
      if (item.href === "/inventory" && enabledModules.inventory === false) return false;
      if (item.href === "/customers" && enabledModules.customers === false) return false;
      if (item.href === "/employees" && enabledModules.employees === false) return false;
      if (item.href === "/accounting" && enabledModules.accounting === false) return false;
      if (item.href === "/reports" && enabledModules.reports === false) return false;
      if (item.href === "/ai" && enabledModules.aiAdvisor === false) return false;
      if (item.href.startsWith("/settings") && enabledModules.settings === false) return false;
    }

    const perms = user?.permissions || [];
    if (perms.length === 0 || perms.includes("*:*")) return true;
    const hasAny = (...keys: string[]) => keys.some((k) => perms.includes(k));
    if (item.href === "/dashboard" || item.href === "/sync") return true;
    if (item.href === "/pos") return hasAny("orders:create");
    if (item.href === "/tables") return hasAny("orders:create", "orders:read");
    if (item.href === "/kds" || item.href === "/bds") return hasAny("kds:bump");
    if (item.href === "/orders") return hasAny("orders:read", "orders:create", "orders:refund");
    if (item.href === "/products") return hasAny("inventory:read", "inventory:adjust", "orders:create");
    if (item.href === "/inventory") return hasAny("inventory:read", "inventory:adjust");
    if (item.href === "/customers") return hasAny("orders:read", "orders:create");
    if (item.href === "/employees") return hasAny("settings:manage");
    if (item.href === "/accounting") return hasAny("accounting:read", "accounting:write");
    if (item.href === "/reports") return hasAny("reports:export", "accounting:read");
    if (item.href === "/ai") return hasAny("reports:export", "accounting:read", "settings:manage");
    if (item.href.startsWith("/settings")) return hasAny("settings:manage");
    return true;
  });

  const sidebarContent = (
    <aside className="w-64 h-full flex-shrink-0 bg-navy-900 text-white flex flex-col border-r border-navy-800">
      <div className="px-5 py-5 border-b border-navy-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gold-500 flex items-center justify-center shadow-sm">
            <span className="text-navy-900 font-extrabold text-lg">N</span>
          </div>
          <div>
            <span className="text-white font-bold text-lg tracking-tight block leading-none">
              NEXORA
            </span>
            <span className="text-[10px] text-gold-400 font-medium tracking-widest uppercase">
              Enterprise POS
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-navy-300 hover:text-white hover:bg-navy-800"
          aria-label="Close Menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1 scrollbar-thin">
        {nav.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/settings"
              ? pathname === "/settings"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150",
                isActive
                  ? "bg-gold-500 text-navy-900 font-semibold shadow-sm"
                  : "text-navy-300 hover:text-white hover:bg-navy-800/80"
              )}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-navy-800 flex items-center justify-between">
        <p className="text-xs text-navy-400">NEXORA POS v0.1.0</p>
        <span className="w-2 h-2 rounded-full bg-emerald-400" title="System Healthy" />
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop / Windows Sidebar */}
      <div className="hidden md:flex h-full">{sidebarContent}</div>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

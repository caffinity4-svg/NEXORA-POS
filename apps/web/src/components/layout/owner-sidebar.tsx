"use client";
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { useTranslations } from "@/lib/i18n";

export function OwnerSidebar() {
  const pathname = usePathname();
  const language = useAuthStore((s) => s.language);
  const t = useTranslations(language);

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
    { href: "/admin", label: "Super Admin", icon: Shield },
  ];

  return (
    <aside className="w-64 flex-shrink-0 bg-navy-900 text-white flex flex-col border-r border-navy-800">
      <div className="px-5 py-5 border-b border-navy-800">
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
}

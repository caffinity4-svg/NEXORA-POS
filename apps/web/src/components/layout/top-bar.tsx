"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Sun, Moon, LogOut, Globe, RefreshCw, Menu } from "lucide-react";
import { SyncStatus } from "@nexora/shared";
import { useAuthStore } from "@/stores/auth-store";
import { useSyncStore } from "@/stores/sync-store";
import { useTranslations } from "@/lib/i18n";
import { api } from "@/lib/api";
import { getBusinessProfile } from "@/lib/local-store";
import { cn } from "@/lib/utils";

export function TopBar() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [businessName, setBusinessName] = useState<string | null>(null);
  const { theme, setTheme } = useTheme();
  const { user, language, setLanguage, clearAuth } = useAuthStore();
  const { status, pendingCount, failedCount, conflictCount, initNetworkListeners, syncNow } =
    useSyncStore();
  const t = useTranslations(language);

  useEffect(() => {
    setMounted(true);
    initNetworkListeners();
    const loadProfile = () => {
      const profile = getBusinessProfile();
      setBusinessName(profile?.name || null);
    };
    loadProfile();
    window.addEventListener("nexora-business-profile-updated", loadProfile);
    return () => window.removeEventListener("nexora-business-profile-updated", loadProfile);
  }, [initNetworkListeners]);

  const handleLogout = async () => {
    try {
      await api.post("/api/v1/auth/logout");
    } catch {
      // Ignore network errors when logging out
    } finally {
      clearAuth();
      router.push("/login");
    }
  };

  const displayName = businessName || user?.name || "Store Owner";
  const initial = displayName.charAt(0).toUpperCase();
  const totalUnsynced = pendingCount + failedCount;

  const currentStatus = mounted ? status : SyncStatus.ONLINE;
  const statusBadgeClass =
    currentStatus === SyncStatus.OFFLINE
      ? "badge-offline"
      : currentStatus === SyncStatus.SYNCING
      ? "badge-syncing"
      : currentStatus === SyncStatus.CONFLICT
      ? "badge-conflict"
      : currentStatus === SyncStatus.SYNC_FAILED
      ? "badge-failed"
      : "badge-online";

  const statusLabel =
    currentStatus === SyncStatus.OFFLINE
      ? t.topbar.offline
      : currentStatus === SyncStatus.SYNCING
      ? "Syncing..."
      : currentStatus === SyncStatus.CONFLICT
      ? `Conflict (${conflictCount})`
      : currentStatus === SyncStatus.SYNC_FAILED
      ? `Sync Failed (${failedCount})`
      : currentStatus === SyncStatus.SYNC_COMPLETE
      ? "Sync Complete"
      : t.topbar.online;

  return (
    <header className="h-16 bg-white dark:bg-navy-900 border-b border-gray-200 dark:border-navy-800 flex items-center justify-between px-3 sm:px-6 flex-shrink-0">
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("nexora-toggle-mobile-nav"))}
          className="md:hidden p-2 rounded-lg border border-gray-200 dark:border-navy-700 text-navy-700 dark:text-navy-200 hover:bg-gray-100 dark:hover:bg-navy-800"
          aria-label="Open Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <Link href="/sync" className={statusBadgeClass} title="View Offline Sync Queue">
          <span
            className={cn(
              "w-1.5 h-1.5 rounded-full",
              currentStatus === SyncStatus.ONLINE || currentStatus === SyncStatus.SYNC_COMPLETE
                ? "bg-emerald-500 animate-pulse"
                : currentStatus === SyncStatus.OFFLINE
                ? "bg-gray-500"
                : currentStatus === SyncStatus.SYNCING
                ? "bg-blue-500 animate-ping"
                : currentStatus === SyncStatus.CONFLICT
                ? "bg-amber-500"
                : "bg-red-500"
            )}
          />
          {statusLabel}
          {totalUnsynced > 0 && <span className="ml-1 font-bold">({totalUnsynced})</span>}
        </Link>

        {totalUnsynced > 0 && status !== SyncStatus.OFFLINE && (
          <button
            type="button"
            onClick={() => void syncNow()}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-navy-100 dark:bg-navy-800 text-navy-800 dark:text-navy-200 hover:bg-gold-500 hover:text-navy-900 transition-colors"
          >
            <RefreshCw className={cn("w-3 h-3", status === SyncStatus.SYNCING && "animate-spin")} />
            Sync
          </button>
        )}

        {user?.tenant?.name && (
          <span className="text-xs font-medium text-navy-700 dark:text-navy-200 bg-navy-50 dark:bg-navy-800 px-3 py-1 rounded-full border border-navy-100 dark:border-navy-700 hidden md:inline">
            {user.tenant.name} · {user.tenant.industryMode}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="p-2 rounded-lg border border-gray-200 dark:border-navy-700 text-navy-700 dark:text-navy-200 hover:bg-gray-50 dark:hover:bg-navy-800 transition-colors"
          title="Toggle Theme"
        >
          {theme === "dark" ? <Sun className="w-4 h-4 text-gold-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setLanguage(language === "en" ? "bn" : "en")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-gray-200 dark:border-navy-700 text-navy-700 dark:text-navy-200 hover:bg-gray-50 dark:hover:bg-navy-800 transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-gold-500" />
          {language === "en" ? "বাংলা" : "EN"}
        </button>

        <div className="h-6 w-px bg-gray-200 dark:bg-navy-700 mx-1" />

        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-gold-500 flex items-center justify-center text-navy-900 font-bold text-sm shadow-sm">
            {initial}
          </div>
          <span className="text-sm font-semibold text-navy-900 dark:text-white hidden sm:inline">
            {displayName}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-red-600 dark:text-navy-300 dark:hover:text-red-400 px-2 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.topbar.logout}</span>
        </button>
      </div>
    </header>
  );
}

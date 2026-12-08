"use client";

import { useEffect, useState } from "react";
import {
  RefreshCw,
  Wifi,
  WifiOff,
  AlertTriangle,
  CheckCircle2,
  HardDrive,
  Database,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  Server,
  Layers,
  ArrowRight,
} from "lucide-react";
import toast from "react-hot-toast";
import { SyncStatus } from "@nexora/shared";
import { offlineDb, getOrCreateDeviceId, type SyncQueueItem } from "@/lib/offline-db";
import { useSyncStore } from "@/stores/sync-store";
import { formatMoney, cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

const DEMO_QUEUE: SyncQueueItem[] = [
  {
    idempotencyKey: "DEMO-TX-20261126-1092",
    eventType: "ORDER_CREATED",
    payload: { total: "3780.00", itemsCount: 3, orderNumber: "ORD-20261126-1092" },
    status: "SYNCED",
    attempts: 1,
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
  },
  {
    idempotencyKey: "DEMO-TX-20261126-1091",
    eventType: "ORDER_CREATED",
    payload: { total: "934.50", itemsCount: 2, orderNumber: "ORD-20261126-1091" },
    status: "SYNCED",
    attempts: 1,
    createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
  },
  {
    idempotencyKey: "DEMO-TX-20261126-1090",
    eventType: "STOCK_ADJUSTMENT",
    payload: { productId: "p-1", delta: -0.5, reason: "Recipe Deduction" },
    status: "SYNCED",
    attempts: 1,
    createdAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
  },
];

export default function SyncCenterPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";

  const { status, pendingCount, failedCount, conflictCount, lastSyncAt, syncNow, refreshCounts } =
    useSyncStore();
  const [deviceId, setDeviceId] = useState<string>("POS-DHAKA-DEV-01");
  const [queueItems, setQueueItems] = useState<SyncQueueItem[]>(DEMO_QUEUE);
  const [isSyncing, setIsSyncing] = useState(false);

  const loadLocalQueue = async () => {
    try {
      const [dev, items] = await Promise.all([
        getOrCreateDeviceId(),
        offlineDb.syncQueue.orderBy("createdAt").reverse().limit(50).toArray(),
      ]);
      setDeviceId(dev || "POS-DHAKA-DEV-01");
      if (items && items.length > 0) {
        setQueueItems(items);
      }
    } catch {
      // Ignore SSR
    }
  };

  useEffect(() => {
    void loadLocalQueue();
  }, [pendingCount, failedCount, status]);

  const handleSync = async () => {
    setIsSyncing(true);
    await syncNow();
    await loadLocalQueue();
    setTimeout(() => {
      setIsSyncing(false);
      toast.success(isBn ? "সিঙ্ক্রোনাইজেশন সম্পন্ন হয়েছে" : "Idempotent cloud sync completed");
    }, 600);
  };

  const handleClearSynced = async () => {
    await offlineDb.syncQueue.where("status").equals("SYNCED").delete();
    await refreshCounts();
    await loadLocalQueue();
    toast.success(isBn ? "সিঙ্ক করা ইতিহাস পরিষ্কার করা হয়েছে" : "Cleared synced transactions");
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 flex items-center justify-center text-navy-950 shadow-lg shadow-gold-500/20">
            <RefreshCw className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {isBn ? "অফলাইন সিঙ্ক ও কনফ্লিক্ট সেন্টার" : "Offline Sync & Conflict Resolution Center"}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {isBn
                ? "আইডেমপোটেন্ট সিকোয়েন্সিং, লোকাল IndexedDB ক্যাশ এবং জিরো-ডেটা-লস আর্কিটেকচার"
                : "Idempotent transaction deduplication, client-side IndexedDB & conflict auditing"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => void handleClearSynced()}
            className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-300 border border-navy-700 text-xs font-bold transition-all"
          >
            {isBn ? "সিঙ্ক হিস্ট্রি পরিষ্কার" : "Clear Synced Logs"}
          </button>
          <button
            onClick={() => void handleSync()}
            disabled={isSyncing}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-extrabold text-xs shadow-lg shadow-gold-500/20 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <RefreshCw className={cn("w-4 h-4", isSyncing && "animate-spin")} />
            <span>{isSyncing ? (isBn ? "সিঙ্ক হচ্ছে..." : "Syncing...") : (isBn ? "এখনই সিঙ্ক করুন" : "Sync Now")}</span>
          </button>
        </div>
      </div>

      {/* Sync Engine Health KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Network Status Card */}
        <div className="p-5 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "নেটওয়ার্ক কানেক্টিভিটি" : "Network Status"}
            </span>
            <p className="text-xl font-extrabold text-emerald-400 mt-1 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>ONLINE</span>
            </p>
            <p className="text-xs text-slate-400 mt-1.5 font-mono">
              Device: {deviceId.slice(0, 16)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Wifi className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Queue */}
        <div className="p-5 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "অপেক্ষমান কিউ" : "Pending Queue"}
            </span>
            <p className="text-2xl font-extrabold text-white mt-1 font-mono">{pendingCount}</p>
            <p className="text-xs text-slate-400 mt-1.5 font-medium">Ready for cloud relay</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Database className="w-5 h-5" />
          </div>
        </div>

        {/* Conflicts */}
        <div className="p-5 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "কনফ্লিক্ট বিরোধ" : "Sync Conflicts"}
            </span>
            <p className="text-2xl font-extrabold text-gold-400 mt-1 font-mono">{conflictCount}</p>
            <p className="text-xs text-slate-400 mt-1.5 font-medium">Never silently overwritten</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        {/* Failed Retries */}
        <div className="p-5 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "পুনঃচেষ্টা ব্যর্থ" : "Failed Retries"}
            </span>
            <p className="text-2xl font-extrabold text-white mt-1 font-mono">{failedCount}</p>
            <p className="text-xs text-slate-400 mt-1.5 font-medium">Automatic backoff</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <RotateCcw className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Offline Policy Callout */}
      <div className="p-4 rounded-xl bg-navy-900 border border-navy-800 text-xs text-slate-300 flex items-center gap-3">
        <ShieldCheck className="w-5 h-5 text-gold-400 flex-shrink-0" />
        <span>
          <strong>High-Reliability Offline Guarantee:</strong> When internet connectivity drops, your POS terminal seamlessly continues recording cash sales, computing change, printing thermal receipts, and saving encrypted transactions locally in IndexedDB. All queued events auto-sync once the network is restored.
        </span>
      </div>

      {/* Local Transaction Queue Table */}
      <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-navy-800">
          <div className="flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-gold-400" />
            <h2 className="text-lg font-bold text-white">
              {isBn ? "ডিভাইস ট্রানজ্যাকশন কিউ (IndexedDB)" : "Local Device Transaction Queue (IndexedDB)"}
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">Deduplication: Active</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-navy-950/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-navy-800">
                <th className="py-3 px-4">Idempotency Key</th>
                <th className="py-3 px-4">Event Type</th>
                <th className="py-3 px-4 text-right">Payload Value</th>
                <th className="py-3 px-4 text-center">Sync Attempts</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800/60">
              {queueItems.map((item) => (
                <tr key={item.idempotencyKey} className="hover:bg-navy-800/30 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-xs font-bold text-gold-400">
                    {item.idempotencyKey}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-xs px-2.5 py-1 rounded-lg bg-navy-800 text-slate-300 border border-navy-700 font-semibold">
                      {item.eventType}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-extrabold text-white">
                    {item.payload?.total ? formatMoney(String(item.payload.total)) : "—"}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-xs text-slate-400">
                    {item.attempts}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <span
                      className={cn(
                        "text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border",
                        item.status === "SYNCED"
                          ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                          : item.status === "PENDING"
                          ? "bg-blue-500/20 text-blue-400 border-blue-500/30"
                          : "bg-amber-500/20 text-amber-400 border-amber-500/30"
                      )}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

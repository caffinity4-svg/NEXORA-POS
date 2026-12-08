"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Coffee,
  CheckCircle2,
  Clock,
  ArrowLeft,
  RotateCcw,
  Sparkles,
  Zap,
  CupSoda,
  Flame,
  Check,
} from "lucide-react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { STORAGE_KEYS, isAppFactoryReset } from "@/lib/local-store";
import {
  type KotPayload,
  detectKitchenStation,
} from "@/components/pos/kot-print-modal";

interface BeverageTicket {
  id: string;
  orderNumber: string;
  customerName?: string;
  drinkName: string;
  qty: number;
  modifiers: string[];
  elapsedSeconds: number;
  station: "HOT_ESPRESSO" | "ICED_COLD" | "SPECIALTY";
  status: "QUEUED" | "BREWING" | "READY";
}

const DEMO_BEVERAGES: BeverageTicket[] = [
  {
    id: "b-1",
    orderNumber: "ORD-1092",
    customerName: "Arif Rahman (VIP)",
    drinkName: "Signature Caramel Macchiato",
    qty: 2,
    modifiers: ["Oat Milk", "Double Shot Espresso", "Extra Caramel Drizzle", "Hot (65°C)"],
    elapsedSeconds: 180,
    station: "HOT_ESPRESSO",
    status: "BREWING",
  },
  {
    id: "b-2",
    orderNumber: "ORD-1091",
    customerName: "Dr. Nusrat Jahan",
    drinkName: "Artisan Iced Flat White",
    qty: 1,
    modifiers: ["Almond Milk", "Less Ice (25%)", "Vanilla Syrup (1 Pump)"],
    elapsedSeconds: 90,
    station: "ICED_COLD",
    status: "QUEUED",
  },
  {
    id: "b-3",
    orderNumber: "ORD-1090",
    customerName: "Tanvir Ahmed",
    drinkName: "Single Origin Cold Brew",
    qty: 2,
    modifiers: ["Sweet Cream Foam", "Black", "Regular Ice"],
    elapsedSeconds: 240,
    station: "ICED_COLD",
    status: "BREWING",
  },
  {
    id: "b-4",
    orderNumber: "ORD-1089",
    customerName: "Counter Pickup",
    drinkName: "Kyoto Grade Matcha Latte",
    qty: 1,
    modifiers: ["Soy Milk", "Honey Sweetened", "Warm"],
    elapsedSeconds: 45,
    station: "SPECIALTY",
    status: "QUEUED",
  },
];

export default function BaristaDisplayPage() {
  const [drinks, setDrinks] = useState<BeverageTicket[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>("ALL");
  const [lastCompleted, setLastCompleted] = useState<BeverageTicket | null>(null);

  // Load persisted barista queue from localStorage on mount
  useEffect(() => {
    try {
      const rawQueue = JSON.parse(localStorage.getItem(STORAGE_KEYS.KOT_QUEUE) || "[]");
      const queuedDrinks: BeverageTicket[] = [];
      if (Array.isArray(rawQueue)) {
        rawQueue.forEach((entry: any, idx: number) => {
          const k: KotPayload | undefined = entry?.kot ? entry.kot : entry;
          if (!k || !Array.isArray(k.items)) return;
          const issuedMs = k.issuedAt ? new Date(k.issuedAt).getTime() : entry?.timestamp;
          const elapsed =
            issuedMs && !Number.isNaN(issuedMs)
              ? Math.max(0, Math.floor((Date.now() - issuedMs) / 1000))
              : 0;
          k.items.forEach((it) => {
            const st = it.station ?? detectKitchenStation(it.name, it.sku);
            if (st !== "BARISTA") return;
            queuedDrinks.push({
              id: `bds-saved-${k.kotNumber || idx}-${it.id}`,
              orderNumber: k.orderNumber,
              customerName: k.customerName || k.tableOrType || "Counter",
              drinkName: it.name,
              qty: it.qty,
              modifiers: it.notes ? [it.notes] : [],
              elapsedSeconds: elapsed,
              station: "HOT_ESPRESSO",
              status: "QUEUED",
            });
          });
        });
      }
      if (isAppFactoryReset()) {
        setDrinks(queuedDrinks);
      } else {
        setDrinks([...queuedDrinks, ...DEMO_BEVERAGES]);
      }
    } catch {
      if (!isAppFactoryReset()) {
        setDrinks(DEMO_BEVERAGES);
      }
    }
  }, []);

  // Listen for live KOTs dispatched from POS — only pick BARISTA-station items
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel("nexora-kot-channel");
      channel.onmessage = (event) => {
        const msg = event.data;
        if (msg?.type === "NEW_KOT" && msg?.kot) {
          const k = msg.kot as KotPayload;
          const baristaItems = k.items.filter(
            (it) => (it.station ?? detectKitchenStation(it.name, it.sku)) === "BARISTA"
          );
          if (baristaItems.length === 0) return; // no drinks in this KOT
          baristaItems.forEach((it) => {
            const ticket: BeverageTicket = {
              id: `bds-${Date.now()}-${it.id}`,
              orderNumber: k.orderNumber,
              customerName: k.customerName || k.tableOrType || "Counter",
              drinkName: it.name,
              qty: it.qty,
              modifiers: it.notes ? [it.notes] : [],
              elapsedSeconds: 0,
              station: "HOT_ESPRESSO",
              status: "QUEUED",
            };
            setDrinks((prev) => [ticket, ...prev]);
            toast.success(`New drink order: ${it.qty}× ${it.name} (${k.orderNumber})`, {
              duration: 4000,
            });
          });
        }
      };
    } catch {
      // Ignore BroadcastChannel errors
    }
    return () => {
      if (channel) channel.close();
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setDrinks((prev) =>
        prev.map((d) => ({ ...d, elapsedSeconds: d.elapsedSeconds + 1 }))
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const advanceDrink = (id: string) => {
    const current = drinks.find((d) => d.id === id);
    if (!current) return;

    if (current.status === "QUEUED") {
      setDrinks((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: "BREWING" as const } : d))
      );
      toast.success(`Brewing started for ${current.drinkName}`);
    } else if (current.status === "BREWING") {
      setDrinks((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: "READY" as const } : d))
      );
      toast.success(`${current.drinkName} marked ready for pickup`);
    } else {
      setLastCompleted(current);
      setDrinks((prev) => prev.filter((d) => d.id !== id));
      toast.success(`Cleared ${current.drinkName}`);
    }
  };

  const recallDrink = () => {
    if (!lastCompleted) return;
    setDrinks((prev) => [lastCompleted, ...prev]);
    toast.success(`Recalled ${lastCompleted.drinkName}`);
    setLastCompleted(null);
  };

  const filtered = drinks.filter((d) => {
    if (activeFilter === "ALL") return true;
    return d.station === activeFilter;
  });

  return (
    <div className="flex-1 flex flex-col p-4 md:p-6 space-y-5 bg-navy-950 text-white min-h-screen select-none">
      {/* Header Banner */}
      <header className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-navy-900/90 border border-navy-700/80 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="p-2.5 rounded-xl bg-navy-800 hover:bg-navy-750 text-slate-300 border border-navy-700 transition-all"
            title="Exit to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 flex items-center justify-center text-navy-950 shadow-lg shadow-gold-500/20">
            <Coffee className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                Barista Display System (BDS)
              </h1>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <p className="text-xs text-slate-400">
              Espresso Pulls · Milk Texturing · Custom Beverage Expeditor
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lastCompleted && (
            <button
              onClick={recallDrink}
              className="px-3.5 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-gold-400 border border-gold-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recall Cup</span>
            </button>
          )}

          <Link
            href="/kds"
            className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 hover:text-white text-xs font-bold border border-navy-700 flex items-center gap-1.5 transition-all"
          >
            <span>← Switch to Kitchen (KDS)</span>
          </Link>

          <div className="px-3.5 py-2 rounded-xl bg-gold-500/20 text-gold-400 border border-gold-500/30 text-xs font-extrabold shadow-sm">
            {drinks.length} Cups in Queue
          </div>
        </div>
      </header>

      {/* Barista Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: "ALL", label: "All Beverages", icon: Coffee },
          { id: "HOT_ESPRESSO", label: "Hot Espresso Bar", icon: Flame },
          { id: "ICED_COLD", label: "Iced & Cold Brews", icon: CupSoda },
          { id: "SPECIALTY", label: "Matcha & Specialty", icon: Sparkles },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveFilter(id)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2",
              activeFilter === id
                ? "bg-gold-500 text-navy-950 shadow-lg shadow-gold-500/20"
                : "bg-navy-900/80 text-slate-400 hover:text-white border border-navy-800"
            )}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Drinks Grid */}
      {filtered.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-12 bg-navy-900/50 rounded-2xl border border-navy-800">
          <div className="w-16 h-16 rounded-2xl bg-navy-900 border border-navy-800 flex items-center justify-center text-gold-400 mb-3">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">All Barista Drinks Cleared!</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            Ready for new espresso & drink orders from POS terminals.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((d) => (
            <div
              key={d.id}
              className={cn(
                "rounded-2xl border p-5 space-y-4 flex flex-col justify-between shadow-2xl transition-all",
                d.status === "BREWING"
                  ? "bg-gradient-to-b from-navy-900 to-amber-950/30 border-amber-500/60 ring-1 ring-amber-500/20"
                  : d.status === "READY"
                  ? "bg-gradient-to-b from-navy-900 to-emerald-950/30 border-emerald-500/60 ring-1 ring-emerald-500/20"
                  : "bg-navy-900/90 border-navy-700/80"
              )}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-navy-800">
                  <div>
                    <span className="font-mono text-xs font-bold text-gold-400">{d.orderNumber}</span>
                    {d.customerName && (
                      <p className="text-[11px] text-slate-400 mt-0.5">{d.customerName}</p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "px-2.5 py-1 rounded-xl text-xs font-mono font-bold flex items-center gap-1",
                      d.elapsedSeconds >= 300
                        ? "bg-red-500 text-white animate-pulse"
                        : "bg-navy-950 text-slate-300 border border-navy-800"
                    )}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>{formatTimer(d.elapsedSeconds)}</span>
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-white leading-snug">
                    <span className="text-gold-400 mr-1.5">{d.qty}×</span>
                    <span>{d.drinkName}</span>
                  </h3>
                </div>

                {/* Modifiers Chips */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Modifiers & Milk:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {d.modifiers.map((mod, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-navy-950 text-gold-300 border border-gold-500/20 font-medium"
                      >
                        {mod}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={() => advanceDrink(d.id)}
                className={cn(
                  "w-full py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95",
                  d.status === "QUEUED" &&
                    "bg-gold-500 hover:bg-gold-400 text-navy-950 shadow-gold-500/20",
                  d.status === "BREWING" &&
                    "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20",
                  d.status === "READY" &&
                    "bg-navy-800 hover:bg-navy-750 text-slate-200 border border-navy-700"
                )}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {d.status === "QUEUED"
                    ? "Start Pulling Espresso"
                    : d.status === "BREWING"
                    ? "Mark Cup Ready for Pickup"
                    : "Clear Cup from BDS"}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

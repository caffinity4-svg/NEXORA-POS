"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ChefHat,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Flame,
  Salad,
  Croissant,
  RotateCcw,
  Volume2,
  AlertTriangle,
  Sparkles,
  Coffee,
  Check,
  ChevronRight,
  Filter,
  Printer,
} from "lucide-react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { STORAGE_KEYS, isAppFactoryReset } from "@/lib/local-store";
import {
  KotPrintModal,
  detectKitchenStation,
  type KotPayload,
} from "@/components/pos/kot-print-modal";

interface KitchenTicketItem {
  id: string;
  name: string;
  qty: number;
  notes?: string;
  course: number;
  station: "GRILL" | "SALAD" | "BAKERY" | "DRINKS";
  status: "SENT_TO_KITCHEN" | "PREPARING" | "READY";
}

interface KitchenTicket {
  id: string;
  orderNumber: string;
  type: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  tableNumber?: string;
  serverName: string;
  elapsedSeconds: number;
  items: KitchenTicketItem[];
}

const INITIAL_TICKETS: KitchenTicket[] = [
  {
    id: "k-1",
    orderNumber: "ORD-20261126-1042",
    type: "DINE_IN",
    tableNumber: "T-04 (Corner)",
    serverName: "Shakil A.",
    elapsedSeconds: 780, // 13 mins - Urgent (Red)
    items: [
      { id: "ki-1", name: "Prime Angus Beef Ribeye", qty: 2, course: 2, station: "GRILL", notes: "Medium Rare, extra peppercorn sauce", status: "PREPARING" },
      { id: "ki-2", name: "Truffle Parmesan Hand-Cut Fries", qty: 2, course: 2, station: "GRILL", status: "PREPARING" },
      { id: "ki-3", name: "Classic Caesar Salad", qty: 1, course: 1, station: "SALAD", notes: "Dressing on the side", status: "READY" },
    ],
  },
  {
    id: "k-2",
    orderNumber: "ORD-20261126-1043",
    type: "TAKEAWAY",
    tableNumber: "Counter Pickup",
    serverName: "Fatima R.",
    elapsedSeconds: 420, // 7 mins - Expedite (Amber)
    items: [
      { id: "ki-4", name: "Artisan Sourdough Sandwich", qty: 1, course: 1, station: "SALAD", notes: "No onions, toasted extra crisp", status: "PREPARING" },
      { id: "ki-5", name: "Belgian Chocolate Lava Cake", qty: 2, course: 2, station: "BAKERY", notes: "Warm with vanilla scoop", status: "SENT_TO_KITCHEN" },
    ],
  },
  {
    id: "k-3",
    orderNumber: "ORD-20261126-1044",
    type: "DINE_IN",
    tableNumber: "T-09 (Patio)",
    serverName: "Mehedi H.",
    elapsedSeconds: 140, // 2 mins - Normal (Green)
    items: [
      { id: "ki-6", name: "Grilled Norwegian Salmon", qty: 1, course: 1, station: "GRILL", notes: "Lemon herb glaze", status: "SENT_TO_KITCHEN" },
      { id: "ki-7", name: "Crispy Calamari Basket", qty: 1, course: 1, station: "GRILL", status: "SENT_TO_KITCHEN" },
    ],
  },
];

export default function KitchenDisplayPage() {
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);

  useEffect(() => {
    try {
      const rawQueue = JSON.parse(localStorage.getItem(STORAGE_KEYS.KOT_QUEUE) || "[]");
      const mappedQueue: KitchenTicket[] = Array.isArray(rawQueue)
        ? rawQueue
            .map((entry: any, idx: number): KitchenTicket | null => {
              const k: KotPayload | undefined = entry?.kot ? entry.kot : entry;
              if (!k || !Array.isArray(k.items)) return null;
              const issuedMs = k.issuedAt ? new Date(k.issuedAt).getTime() : entry?.timestamp;
              const elapsed =
                issuedMs && !Number.isNaN(issuedMs)
                  ? Math.max(0, Math.floor((Date.now() - issuedMs) / 1000))
                  : 0;
              const kitchenItems = k.items
                .map((it) => {
                  const st = it.station ?? detectKitchenStation(it.name, it.sku);
                  if (st === "BARISTA") return null; // Barista items go to BDS, not KDS
                  return {
                    id: it.id,
                    name: it.name,
                    qty: it.qty,
                    notes: it.notes,
                    course: 1,
                    station: (st === "BAKERY" ? "BAKERY" : "GRILL") as KitchenTicket["items"][number]["station"],
                    status: "SENT_TO_KITCHEN" as const,
                  };
                })
                .filter((it): it is NonNullable<typeof it> => it !== null);
              if (kitchenItems.length === 0) return null;
              return {
                id: `kot-saved-${k.kotNumber || idx}-${k.orderNumber}`,
                orderNumber: k.orderNumber,
                type:
                  k.orderType === "TAKEAWAY"
                    ? "TAKEAWAY"
                    : k.orderType === "DELIVERY"
                    ? "DELIVERY"
                    : "DINE_IN",
                tableNumber: k.tableOrType,
                serverName: k.customerName || "POS Cashier",
                elapsedSeconds: elapsed,
                items: kitchenItems,
              };
            })
            .filter((t): t is KitchenTicket => t !== null)
        : [];
      if (isAppFactoryReset()) {
        setTickets(mappedQueue);
      } else {
        setTickets([...mappedQueue, ...INITIAL_TICKETS]);
      }
    } catch {
      if (!isAppFactoryReset()) {
        setTickets(INITIAL_TICKETS);
      }
    }
  }, []);
  const [activeStation, setActiveStation] = useState<string>("ALL");
  const [recentlyBumped, setRecentlyBumped] = useState<KitchenTicket | null>(null);
  const [printKot, setPrintKot] = useState<KotPayload | null>(null);

  // Listen for live KOTs dispatched/printed from POS
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel("nexora-kot-channel");
      channel.onmessage = (event) => {
        const msg = event.data;
        if (msg?.type === "NEW_KOT" && msg?.kot) {
          const k = msg.kot as KotPayload;
          const kitchenItems = k.items
            .map((it) => {
              const st = it.station ?? detectKitchenStation(it.name, it.sku);
              if (st === "BARISTA") return null; // Barista items go to BDS, not KDS
              return {
                id: it.id,
                name: it.name,
                qty: it.qty,
                notes: it.notes,
                course: 1,
                station: (st === "BAKERY" ? "BAKERY" : "GRILL") as KitchenTicket["items"][number]["station"],
                status: "SENT_TO_KITCHEN" as const,
              };
            })
            .filter((it): it is NonNullable<typeof it> => it !== null);
          if (kitchenItems.length === 0) return;

          const mappedTicket: KitchenTicket = {
            id: `kot-${Date.now()}`,
            orderNumber: k.orderNumber,
            type:
              k.orderType === "TAKEAWAY"
                ? "TAKEAWAY"
                : k.orderType === "DELIVERY"
                ? "DELIVERY"
                : "DINE_IN",
            tableNumber: k.tableOrType,
            serverName: k.customerName || "POS Cashier",
            elapsedSeconds: 0,
            items: kitchenItems,
          };
          setTickets((prev) => [mappedTicket, ...prev]);
          toast.success(
            `New KOT ${k.kotNumber} (${k.tableOrType}) received!`,
            { duration: 5000 }
          );
        }
      };
    } catch {
      // Ignore BroadcastChannel errors
    }
    return () => {
      if (channel) channel.close();
    };
  }, []);

  // Live seconds ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setTickets((prev) =>
        prev.map((t) => ({ ...t, elapsedSeconds: t.elapsedSeconds + 1 }))
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const bumpItem = (ticketId: string, itemId: string) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          items: t.items.map((item) => {
            if (item.id !== itemId) return item;
            const nextStatus =
              item.status === "SENT_TO_KITCHEN"
                ? "PREPARING"
                : item.status === "PREPARING"
                ? "READY"
                : "READY";
            return { ...item, status: nextStatus };
          }),
        };
      })
    );
  };

  const completeTicket = (ticketId: string) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (target) {
      setRecentlyBumped(target);
      try {
        const rawQueue = JSON.parse(localStorage.getItem(STORAGE_KEYS.KOT_QUEUE) || "[]");
        if (Array.isArray(rawQueue)) {
          const remaining = rawQueue.filter((entry: any) => {
            const k = entry?.kot ? entry.kot : entry;
            return k?.orderNumber !== target.orderNumber;
          });
          localStorage.setItem(STORAGE_KEYS.KOT_QUEUE, JSON.stringify(remaining));
        }
      } catch {}
    }
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
    toast.success(`Ticket ${target?.orderNumber || ""} bumped to Expeditor`);
  };

  const recallTicket = () => {
    if (!recentlyBumped) return;
    setTickets((prev) => [recentlyBumped, ...prev]);
    toast.success(`Recalled ticket ${recentlyBumped.orderNumber}`);
    setRecentlyBumped(null);
  };

  const filteredTickets = tickets.filter((t) => {
    if (activeStation === "ALL") return true;
    return t.items.some((i) => i.station === activeStation);
  });

  return (
    <div className="flex-1 flex flex-col p-4 md:p-6 space-y-5 bg-navy-950 text-white min-h-screen select-none">
      {/* KDS Header & Command Bar */}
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
            <ChefHat className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                Kitchen Display System (KDS)
              </h1>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <p className="text-xs text-slate-400">
              Live Cooking Stations · Bump Automation · Course Management
            </p>
          </div>
        </div>

        {/* Station Navigation & Recall */}
        <div className="flex flex-wrap items-center gap-2.5">
          {recentlyBumped && (
            <button
              onClick={recallTicket}
              className="px-3.5 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-gold-400 border border-gold-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recall {recentlyBumped.orderNumber.slice(-4)}</span>
            </button>
          )}

          <Link
            href="/bds"
            className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 hover:text-white text-xs font-bold border border-navy-700 flex items-center gap-1.5 transition-all"
          >
            <Coffee className="w-4 h-4 text-gold-400" />
            <span>Switch to Barista (BDS) →</span>
          </Link>

          <div className="px-3.5 py-2 rounded-xl bg-emerald-950/70 text-emerald-400 border border-emerald-800 text-xs font-extrabold shadow-sm">
            {tickets.length} Active Queue
          </div>
        </div>
      </header>

      {/* Station Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: "ALL", label: "All Stations", icon: ChefHat },
          { id: "GRILL", label: "Hot Grill & Steaks", icon: Flame },
          { id: "SALAD", label: "Cold Prep & Salads", icon: Salad },
          { id: "BAKERY", label: "Bakery & Desserts", icon: Croissant },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveStation(id)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2",
              activeStation === id
                ? "bg-gold-500 text-navy-950 shadow-lg shadow-gold-500/20"
                : "bg-navy-900/80 text-slate-400 hover:text-white border border-navy-800"
            )}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tickets Board Grid */}
      {filteredTickets.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-12 bg-navy-900/50 rounded-2xl border border-navy-800">
          <div className="w-16 h-16 rounded-2xl bg-navy-900 border border-navy-800 flex items-center justify-center text-gold-400 mb-3">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">All Kitchen Tickets Cleared!</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            Ready for new tickets from POS register. New dine-in and takeaway orders will pop up instantly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-5 items-start">
          {filteredTickets.map((ticket) => {
            const isOverdue = ticket.elapsedSeconds >= 600; // >10 mins
            const isWarning = ticket.elapsedSeconds >= 300 && !isOverdue; // 5-10 mins
            const allReady = ticket.items.every((i) => i.status === "READY");

            return (
              <div
                key={ticket.id}
                className={cn(
                  "bg-navy-900/90 rounded-2xl border flex flex-col overflow-hidden shadow-2xl transition-all",
                  isOverdue
                    ? "border-red-500/80 ring-2 ring-red-500/30"
                    : isWarning
                    ? "border-amber-500/70"
                    : "border-navy-700/90"
                )}
              >
                {/* Ticket Urgency Header */}
                <div
                  className={cn(
                    "px-4 py-3.5 flex items-center justify-between border-b transition-colors",
                    isOverdue
                      ? "bg-gradient-to-r from-red-950/80 to-navy-900 border-red-500/50"
                      : isWarning
                      ? "bg-gradient-to-r from-amber-950/60 to-navy-900 border-amber-500/40"
                      : "bg-navy-950/80 border-navy-800"
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-sm text-gold-400">
                        {ticket.orderNumber}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-navy-800 text-slate-300 border border-navy-700">
                        {ticket.type.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {ticket.tableNumber} • {ticket.serverName}
                    </p>
                  </div>

                  {/* Timer Badge */}
                  <div
                    className={cn(
                      "px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold flex items-center gap-1.5 shadow-sm",
                      isOverdue
                        ? "bg-red-500 text-white animate-pulse"
                        : isWarning
                        ? "bg-amber-500 text-navy-950"
                        : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    )}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>{formatTimer(ticket.elapsedSeconds)}</span>
                  </div>
                </div>

                {/* Items List */}
                <div className="p-4 space-y-2.5 flex-1">
                  {ticket.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => bumpItem(ticket.id, item.id)}
                      className={cn(
                        "w-full text-left p-3 rounded-xl border transition-all active:scale-[0.98]",
                        item.status === "READY"
                          ? "bg-emerald-950/40 border-emerald-600/70 text-emerald-300"
                          : item.status === "PREPARING"
                          ? "bg-amber-950/40 border-amber-600/70 text-amber-200"
                          : "bg-navy-950/70 border-navy-800 hover:border-gold-500/50 text-white"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm leading-snug flex items-center gap-1.5">
                          <span className="text-gold-400 font-extrabold">{item.qty}×</span>
                          <span>{item.name}</span>
                        </span>
                        <span
                          className={cn(
                            "text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-md",
                            item.status === "READY"
                              ? "bg-emerald-500 text-navy-950"
                              : item.status === "PREPARING"
                              ? "bg-amber-500 text-navy-950"
                              : "bg-navy-800 text-slate-400"
                          )}
                        >
                          {item.status.replace("_", " ")}
                        </span>
                      </div>

                      {item.notes && (
                        <p className="text-xs text-gold-300 font-semibold mt-1 bg-gold-500/10 px-2 py-0.5 rounded-md inline-block">
                          ⚠️ Note: {item.notes}
                        </p>
                      )}
                    </button>
                  ))}
                </div>

                {/* Bump Ticket & Print KOT Footer Buttons */}
                <div className="p-3.5 border-t border-navy-800 bg-navy-950/60 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPrintKot({
                        kotNumber: `KOT-${ticket.orderNumber.replace(/[^0-9]/g, "").slice(-4) || "100"}`,
                        orderNumber: ticket.orderNumber,
                        tableOrType: ticket.tableNumber || ticket.type,
                        orderType: ticket.type,
                        customerName: ticket.serverName,
                        issuedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                        items: ticket.items.map((it) => ({
                          id: it.id,
                          name: it.name,
                          qty: it.qty,
                          notes: it.notes,
                          station:
                            it.station === "DRINKS"
                              ? "BARISTA"
                              : it.station === "BAKERY"
                              ? "BAKERY"
                              : "HOT_KITCHEN",
                        })),
                      })
                    }
                    className="px-3.5 py-3 rounded-xl bg-navy-800 hover:bg-navy-700 text-gold-400 border border-navy-700 font-bold text-xs flex items-center gap-1.5 transition-all"
                    title="Print Kitchen KOT"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print KOT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => completeTicket(ticket.id)}
                    className={cn(
                      "flex-1 py-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95",
                      allReady
                        ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/25"
                        : "bg-gold-500 hover:bg-gold-400 text-navy-950 shadow-gold-500/20"
                    )}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{allReady ? "Order Ready — Bump" : "Bump Ticket"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {printKot && <KotPrintModal kot={printKot} onClose={() => setPrintKot(null)} />}
    </div>
  );
}

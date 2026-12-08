"use client";
import { useState, useMemo } from "react";
import { Printer, MessageSquare, ChefHat, CheckCircle2, X, Coffee, Flame, Croissant } from "lucide-react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";

export type KitchenStationId = "HOT_KITCHEN" | "BARISTA" | "BAKERY";

export interface KotTicketItem {
  id: string;
  name: string;
  sku?: string;
  qty: number;
  notes?: string;
  station?: KitchenStationId;
}

export interface KotPayload {
  kotNumber: string;
  orderNumber: string;
  tableOrType: string;
  orderType: string;
  customerName?: string;
  cashierName?: string;
  issuedAt: string;
  items: KotTicketItem[];
}

export interface KitchenStationConfig {
  id: KitchenStationId;
  label: string;
  labelBn: string;
  printerName: string;
  smsPhone: string;
}

export const KITCHEN_STATIONS: Record<KitchenStationId, KitchenStationConfig> = {
  HOT_KITCHEN: {
    id: "HOT_KITCHEN",
    label: "Hot Kitchen / Main",
    labelBn: "à¦®à§‡à¦‡à¦¨ à¦•à¦¿à¦šà§‡à¦¨ (Hot Kitchen)",
    printerName: "KITCHEN-PRINTER-01 (80mm)",
    smsPhone: "+880 1711-000101",
  },
  BARISTA: {
    id: "BARISTA",
    label: "Barista / Beverage Bar",
    labelBn: "à¦¬à¦¾à¦°à¦¿à¦¸à§à¦¤à¦¾ / à¦•à¦«à¦¿ à¦¬à¦¾à¦°",
    printerName: "BARISTA-PRINTER-02 (80mm)",
    smsPhone: "+880 1711-000102",
  },
  BAKERY: {
    id: "BAKERY",
    label: "Bakery & Pastry",
    labelBn: "à¦¬à§‡à¦•à¦¾à¦°à¦¿ à¦“ à¦ªà§‡à¦¸à§à¦Ÿà§à¦°à¦¿",
    printerName: "BAKERY-PRINTER-03 (58mm)",
    smsPhone: "+880 1711-000103",
  },
};

/** Map a category name → KitchenStationId (category takes priority over item name). */
export function stationFromCategory(categoryName?: string): KitchenStationId | null {
  if (!categoryName) return null;
  const c = categoryName.toLowerCase();
  if (
    c.includes("beverage") || c.includes("coffee") || c.includes("drink") ||
    c.includes("juice") || c.includes("tea") || c.includes("bar") ||
    c.includes("espresso") || c.includes("latte") || c.includes("brew") ||
    c.includes("smoothie") || c.includes("milkshake") || c.includes("mocktail") ||
    c.includes("cocktail") || c.includes("shake") || c.includes("soda")
  ) return "BARISTA";
  if (
    c.includes("bakery") || c.includes("dessert") || c.includes("pastry") ||
    c.includes("cake") || c.includes("sweet") || c.includes("bread") ||
    c.includes("cookie") || c.includes("muffin") || c.includes("waffle") ||
    c.includes("pancake") || c.includes("croissant")
  ) return "BAKERY";
  return "HOT_KITCHEN";
}

export function detectKitchenStation(name: string, sku?: string): KitchenStationId {
  const s = `${sku ?? ""} ${name}`.toUpperCase();
  if (
    s.includes("BEV") ||
    s.includes("COFFEE") ||
    s.includes("LATTE") ||
    s.includes("MACCHIATO") ||
    s.includes("BREW") ||
    s.includes("TEA") ||
    s.includes("MATCHA") ||
    s.includes("JUICE") ||
    s.includes("DRINK") ||
    s.includes("MOJITO")
  ) {
    return "BARISTA";
  }
  if (
    s.includes("BAK") ||
    s.includes("CROISSANT") ||
    s.includes("CAKE") ||
    s.includes("PASTRY") ||
    s.includes("MUFFIN") ||
    s.includes("COOKIE") ||
    s.includes("DESSERT")
  ) {
    return "BAKERY";
  }
  return "HOT_KITCHEN";
}

export function dispatchKotToKitchens(kot: KotPayload, sendSms: boolean) {
  const grouped = new Map<KitchenStationId, KotTicketItem[]>();
  for (const item of kot.items) {
    const station = item.station ?? detectKitchenStation(item.name, item.sku);
    const list = grouped.get(station) ?? [];
    list.push({ ...item, station });
    grouped.set(station, list);
  }

  const dispatches = Array.from(grouped.entries()).map(([stationId, items]) => ({
    station: KITCHEN_STATIONS[stationId],
    items,
    smsSent: sendSms,
    dispatchedAt: new Date().toISOString(),
  }));

  try {
    const payload = {
      type: "NEW_KOT",
      kot,
      dispatches,
      timestamp: Date.now(),
    };
    const channel = new BroadcastChannel("nexora-kot-channel");
    channel.postMessage(payload);
    channel.close();

    const existing = JSON.parse(localStorage.getItem("nexora_kot_queue") || "[]");
    localStorage.setItem("nexora_kot_queue", JSON.stringify([payload, ...existing].slice(0, 30)));
  } catch {
    // Ignore storage/broadcast errors in restricted environments
  }

  return dispatches;
}

interface KotPrintModalProps {
  kot: KotPayload;
  isBn?: boolean;
  onClose: () => void;
}

export function KotPrintModal({ kot, isBn = false, onClose }: KotPrintModalProps) {
  const [paperSize, setPaperSize] = useState<"58MM" | "80MM">("80MM");
  const [dispatched, setDispatched] = useState(false);

  const stationGroups = useMemo(() => {
    const map = new Map<KitchenStationId, KotTicketItem[]>();
    for (const item of kot.items) {
      const st = item.station ?? detectKitchenStation(item.name, item.sku);
      const list = map.get(st) ?? [];
      list.push({ ...item, station: st });
      map.set(st, list);
    }
    return Array.from(map.entries()).map(([stationId, items]) => ({
      config: KITCHEN_STATIONS[stationId],
      items,
    }));
  }, [kot]);

  const handlePrintAndDispatch = () => {
    const dispatches = dispatchKotToKitchens(kot, false);
    setDispatched(true);

    const stationNames = dispatches.map((d) => d.station.label).join(", ");
    toast.success(
      isBn
        ? `KOT à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ à¦“ ${stationNames}-à¦ à¦ªà¦¾à¦ à¦¾à¦¨à§‹ à¦¹à§Ÿà§‡à¦›à§‡! `
        : `KOT printed & routed to ${stationNames}!`,
      { duration: 4000 }
    );

    setTimeout(() => {
      window.print();
    }, 150);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-navy-800 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl border border-gray-200 dark:border-navy-700">
        {/* Top Controls (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-gold-500/15 text-gold-500">
              <ChefHat className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-black text-navy-900 dark:text-white">
                {isBn ? "KOT à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ à¦“ à¦•à¦¿à¦šà§‡à¦¨ à¦¡à¦¿à¦¸à¦ªà§à¦¯à¦¾à¦š" : "KOT Print & Kitchen Dispatch"}
              </h3>
              <p className="text-xs text-gray-500 dark:text-navy-300">
                {isBn
                  ? "à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ à¦•à¦°à§à¦¨ à¦à¦¬à¦‚ à¦¸à¦‚à¦¶à§à¦²à¦¿à¦·à§à¦Ÿ à¦•à¦¿à¦šà§‡à¦¨à§‡ à¦…à¦Ÿà§‹-à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ à¦“ SMS à¦ªà¦¾à¦ à¦¾à¦¨"
                  : "Print thermal KOT and route to matching station printer"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-gray-100 dark:bg-navy-900 p-1">
              {(["58MM", "80MM"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPaperSize(sz)}
                  className={cn(
                    "px-2.5 py-1 rounded text-xs font-bold transition-all",
                    paperSize === sz
                      ? "bg-gold-500 text-navy-950"
                      : "text-gray-600 dark:text-navy-300"
                  )}
                >
                  {sz}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-navy-700 text-gray-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Kitchen Routing Info (hidden when printing) */}
        <div className="p-3 rounded-xl bg-navy-50 dark:bg-navy-900 border border-navy-200 dark:border-navy-700 text-xs print:hidden">
          <p className="font-bold text-navy-900 dark:text-white mb-1 flex items-center gap-1.5">
            <ChefHat className="w-3.5 h-3.5 text-gold-500" />
            {isBn ? "à¦¸à§à¦¬à¦¯à¦¼à¦‚à¦•à§à¦°à¦¿à¦¯à¦¼ à¦°à¦¾à¦‰à¦Ÿà¦¿à¦‚ â€” à¦•à§‹à¦¨ à¦†à¦‡à¦Ÿà§‡à¦® à¦•à§‹à¦¥à¦¾à¦¯à¦¼ à¦¯à¦¾à¦¬à§‡:" : "Auto-Routing â€” Items dispatched to:"}
          </p>
          {stationGroups.map((g) => (
            <div key={g.config.id} className="flex items-start gap-2 mt-1 text-gray-600 dark:text-navy-300">
              {g.config.id === "BARISTA" && <Coffee className="w-3.5 h-3.5 text-gold-500 flex-shrink-0 mt-0.5" />}
              {g.config.id === "HOT_KITCHEN" && <Flame className="w-3.5 h-3.5 text-red-500 flex-shrink-0 mt-0.5" />}
              {g.config.id === "BAKERY" && <Croissant className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />}
              <span>
                <span className="font-bold text-navy-900 dark:text-white">{g.config.label}</span>
                {" → "}
                {g.items.map((it) => `${it.qty}× ${it.name}`).join(", ")}
              </span>
            </div>
          ))}
        </div>

        {/* Printable KOT Ticket(s) â€” one ticket per Kitchen Station */}
        <div className="max-h-[45vh] overflow-y-auto space-y-4 print:max-h-none print:overflow-visible">
          {stationGroups.map(({ config, items }) => (
            <div
              key={config.id}
              className={cn(
                "mx-auto bg-white text-black p-4 border border-dashed border-gray-400 font-mono text-xs space-y-2.5 print:border-0 print:p-0",
                paperSize === "58MM" ? "w-[58mm]" : "w-[80mm]"
              )}
            >
              <div className="text-center border-b border-dashed border-gray-400 pb-2">
                <p className="text-[10px] uppercase tracking-widest font-bold">
                  *** KITCHEN ORDER TICKET ***
                </p>
                <p className="text-sm font-black mt-0.5 flex items-center justify-center gap-1">
                  {config.id === "BARISTA" && <Coffee className="w-3.5 h-3.5 inline" />}
                  {config.id === "HOT_KITCHEN" && <Flame className="w-3.5 h-3.5 inline" />}
                  {config.id === "BAKERY" && <Croissant className="w-3.5 h-3.5 inline" />}
                  {config.label.toUpperCase()}
                </p>
                <p className="text-[10px] text-gray-600">{config.printerName}</p>
              </div>

              <div className="space-y-0.5 text-[11px] border-b border-dashed border-gray-400 pb-2">
                <div className="flex justify-between">
                  <span>KOT #:</span>
                  <span className="font-bold">{kot.kotNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>Order #:</span>
                  <span className="font-bold">{kot.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>Table/Type:</span>
                  <span className="font-black text-xs">{kot.tableOrType}</span>
                </div>
                <div className="flex justify-between">
                  <span>Time:</span>
                  <span>{kot.issuedAt}</span>
                </div>
                {kot.customerName && (
                  <div className="flex justify-between">
                    <span>Guest:</span>
                    <span>{kot.customerName}</span>
                  </div>
                )}
              </div>

              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-gray-300">
                    <th className="text-left py-1 w-10">QTY</th>
                    <th className="text-left py-1">ITEM</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.id} className="border-b border-dotted border-gray-200">
                      <td className="py-1.5 font-black text-sm align-top">{it.qty}x</td>
                      <td className="py-1.5 align-top">
                        <p className="font-bold">{it.name}</p>
                        {it.notes && (
                          <p className="text-[10px] italic text-gray-700">Note: {it.notes}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-1 text-center text-[10px] text-gray-600 border-t border-dashed border-gray-400">
                <p className="font-bold">--- PREPARE IMMEDIATELY ---</p>
              </div>
            </div>
          ))}
        </div>

        {dispatched && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-2 print:hidden">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>
              {isBn
                ? "KOT à¦¸à¦«à¦²à¦­à¦¾à¦¬à§‡ à¦•à¦¿à¦šà§‡à¦¨ à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿà¦¾à¦° à¦“ SMS-à¦ à¦ªà¦¾à¦ à¦¾à¦¨à§‹ à¦¹à§Ÿà§‡à¦›à§‡!"
                : "KOT dispatched to Station Printer(s)!"}
            </span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-navy-700 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300"
          >
            {isBn ? "à¦¬à¦¨à§à¦§ à¦•à¦°à§à¦¨" : "Close"}
          </button>
          <button
            type="button"
            onClick={handlePrintAndDispatch}
            className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-black text-xs flex items-center gap-2 shadow-lg"
          >
            <Printer className="w-4 h-4" />
            {isBn ? "KOT à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ à¦“ à¦•à¦¿à¦šà§‡à¦¨à§‡ à¦ªà¦¾à¦ à¦¾à¦¨" : "Print KOT & Send to Kitchen"}
          </button>
        </div>
      </div>
    </div>
  );
}



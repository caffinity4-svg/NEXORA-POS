"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  TrendingUp,
  ShoppingBag,
  AlertTriangle,
  Monitor,
  Package,
  Warehouse,
  ClipboardList,
  Settings,
  DollarSign,
  Users,
  Clock,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Coffee,
  CheckCircle2,
  ChefHat,
  UtensilsCrossed,
  Layers,
  Bot,
  ChevronRight,
  Building2,
  RefreshCw,
} from "lucide-react";
import { formatMoney } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { STORAGE_KEYS, isAppFactoryReset, loadCollection, type StoredOrder } from "@/lib/local-store";

// Hourly sales data for today's visual trend
const HOURLY_SALES = [
  { hour: "9 AM", amount: 1800, height: "18%" },
  { hour: "10 AM", amount: 3200, height: "32%" },
  { hour: "11 AM", amount: 4800, height: "48%" },
  { hour: "12 PM", amount: 8900, height: "89%" }, // Lunch rush
  { hour: "1 PM", amount: 9600, height: "96%" },
  { hour: "2 PM", amount: 7400, height: "74%" },
  { hour: "3 PM", amount: 3800, height: "38%" },
  { hour: "4 PM", amount: 4200, height: "42%" },
  { hour: "5 PM", amount: 5900, height: "59%" },
  { hour: "6 PM", amount: 8400, height: "84%" }, // Evening rush
  { hour: "7 PM", amount: 10000, height: "100%" },
  { hour: "8 PM", amount: 7800, height: "78%" },
];

const RECENT_ORDERS = [
  {
    id: "ord-1092",
    orderNumber: "ORD-20261126-1092",
    table: "Table 04",
    type: "DINE_IN",
    items: "2x Ribeye Steak, 1x Truffle Fries, 2x Fresh Lemonade",
    total: "3850.00",
    status: "PREPARING",
    time: "4 mins ago",
    station: "Kitchen (KDS)",
  },
  {
    id: "ord-1091",
    orderNumber: "ORD-20261126-1091",
    table: "Barista Counter",
    type: "TAKEAWAY",
    items: "2x Caramel Macchiato, 1x Croissant Almond",
    total: "940.00",
    status: "READY",
    time: "11 mins ago",
    station: "Barista (BDS)",
  },
  {
    id: "ord-1090",
    orderNumber: "ORD-20261126-1090",
    table: "Table 09",
    type: "DINE_IN",
    items: "1x Grilled Salmon, 1x Caesar Salad, 2x Sparkling Water",
    total: "2480.00",
    status: "SERVED",
    time: "24 mins ago",
    station: "Completed",
  },
  {
    id: "ord-1089",
    orderNumber: "ORD-20261126-1089",
    table: "Takeaway",
    type: "DELIVERY",
    items: "3x Beef Bacon Burger, 3x Potato Wedges",
    total: "2150.00",
    status: "PAID",
    time: "38 mins ago",
    station: "Dispatched",
  },
];

const TOP_PRODUCTS = [
  {
    name: "Caramel Macchiato (Signature)",
    category: "Beverages",
    soldCount: 52,
    revenue: "18200.00",
    growth: "+24%",
  },
  {
    name: "Prime Angus Beef Ribeye",
    category: "Main Kitchen",
    soldCount: 28,
    revenue: "36400.00",
    growth: "+18%",
  },
  {
    name: "Artisan Sourdough Toast & Eggs",
    category: "Bakery / Breakfast",
    soldCount: 34,
    revenue: "11900.00",
    growth: "+12%",
  },
  {
    name: "Crispy Calamari Basket",
    category: "Appetizers",
    soldCount: 22,
    revenue: "9240.00",
    growth: "+8%",
  },
];

export default function OwnerDashboardPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";
  const [timeRange, setTimeRange] = useState<"TODAY" | "WEEK" | "MONTH">("TODAY");
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [storedOrders, setStoredOrders] = useState<StoredOrder[]>([]);
  const [tableStats, setTableStats] = useState<{ occupied: number; total: number }>({ occupied: 14, total: 18 });
  const [invStats, setInvStats] = useState({
    stockInCost: 0,
    stockOutCost: 0,
    currentStockValue: 0,
    pendingBazar: 0,
    movementCount: 0,
  });

  useEffect(() => {
    const loadDashboardData = () => {
      try {
        const hasOrdersKey = localStorage.getItem(STORAGE_KEYS.ORDERS) !== null;
        const reset = isAppFactoryReset();
        if (reset || hasOrdersKey) {
          setIsLiveMode(true);
          setStoredOrders(loadCollection<StoredOrder>(STORAGE_KEYS.ORDERS, []));
        }
        const hasTablesKey = localStorage.getItem(STORAGE_KEYS.TABLES) !== null;
        if (reset || hasTablesKey) {
          const tbls = loadCollection<any>(STORAGE_KEYS.TABLES, []);
          const occ = tbls.filter((t) => t.status === "OCCUPIED").length;
          setTableStats({ occupied: occ, total: tbls.length });
        }

        // Load Inventory Stock, Movements (In/Out Costing), and Bazar Requisitions
        const stockRows = loadCollection<any>(STORAGE_KEYS.INVENTORY, []);
        const movRows = loadCollection<any>(STORAGE_KEYS.INVENTORY_MOVEMENTS, []);
        const reqRows = loadCollection<any>(STORAGE_KEYS.BAZAR_REQUISITIONS, []);

        const currentStockValue = stockRows.reduce(
          (sum, s) => sum + (parseFloat(s.quantity) || 0) * (parseFloat(s.costPrice) || 0),
          0
        );
        let stockInCost = 0;
        let stockOutCost = 0;
        for (const m of movRows) {
          const cost = parseFloat(m.purchaseCost || "0") || 0;
          if (m.type === "ADJUSTMENT_OUT" || m.type === "WASTE" || String(m.quantity || "").startsWith("-")) {
            stockOutCost += cost;
          } else {
            stockInCost += cost;
          }
        }
        const pendingBazar = reqRows.filter((r) => r.status !== "PURCHASED").length;

        setInvStats({
          stockInCost,
          stockOutCost,
          currentStockValue,
          pendingBazar,
          movementCount: movRows.length,
        });
      } catch {}
    };

    loadDashboardData();
    window.addEventListener("nexora-inventory-updated", loadDashboardData);
    window.addEventListener("storage", loadDashboardData);
    return () => {
      window.removeEventListener("nexora-inventory-updated", loadDashboardData);
      window.removeEventListener("storage", loadDashboardData);
    };
  }, []);

  const validOrders = useMemo(
    () => storedOrders.filter((o) => o.status !== "VOIDED"),
    [storedOrders]
  );

  const grossSalesNum = useMemo(
    () => validOrders.reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0),
    [validOrders]
  );

  // Summary Metrics
  const grossSalesToday = isLiveMode
    ? grossSalesNum.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "75,800.00";
  const totalOrdersToday = isLiveMode ? validOrders.length : 142;
  const avgTicket = isLiveMode
    ? validOrders.length > 0
      ? Math.round(grossSalesNum / validOrders.length)
      : 0
    : 534;
  const netProfitToday = isLiveMode
    ? (grossSalesNum * 0.388).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "29,450.00";
  const activeTablesCount = isLiveMode ? `${tableStats.occupied} / ${tableStats.total}` : "14 / 18";

  const recentOrders = useMemo(() => {
    if (!isLiveMode) return RECENT_ORDERS;
    return storedOrders.slice(0, 6).map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      table: o.tableNumber || o.type,
      type: o.type,
      items: o.items.map((i) => `${i.quantity}x ${i.product.name}`).join(", "),
      total: o.total,
      status: o.status === "COMPLETED" ? "PAID" : o.status,
      time: o.createdAt,
      station: o.status === "VOIDED" ? "Voided" : "POS",
    }));
  }, [isLiveMode, storedOrders]);

  const topProducts = useMemo(() => {
    if (!isLiveMode) return TOP_PRODUCTS;
    const map = new Map<string, { name: string; category: string; soldCount: number; revenue: number; growth: string }>();
    for (const o of validOrders) {
      for (const item of o.items) {
        const key = item.product.name;
        const existing = map.get(key) || { name: key, category: "POS Sale", soldCount: 0, revenue: 0, growth: "+100%" };
        existing.soldCount += parseFloat(item.quantity) || 1;
        existing.revenue += parseFloat(item.total) || 0;
        map.set(key, existing);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4)
      .map((p) => ({ ...p, revenue: p.revenue.toFixed(2) }));
  }, [isLiveMode, validOrders]);

  const hourlySales = useMemo(() => {
    if (!isLiveMode) return HOURLY_SALES;
    const hours = ["9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM", "5 PM", "6 PM", "7 PM", "8 PM"];
    const buckets = new Array(hours.length).fill(0);
    for (const o of validOrders) {
      const d = o.createdAtIso ? new Date(o.createdAtIso) : new Date();
      const h = d.getHours();
      const idx = Math.max(0, Math.min(hours.length - 1, h - 9));
      buckets[idx] += parseFloat(o.total) || 0;
    }
    const maxVal = Math.max(...buckets, 1);
    return hours.map((hour, i) => ({
      hour,
      amount: buckets[i],
      height: buckets[i] > 0 ? `${Math.max(8, Math.round((buckets[i] / maxVal) * 100))}%` : "4%",
    }));
  }, [isLiveMode, validOrders]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Executive Welcome & Live Shift Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-navy-900 via-navy-900 to-navy-800 p-6 md:p-8 rounded-2xl border border-navy-700/80 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gold-500/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                {isBn ? "লাইভ রেজিস্টার শিফট সক্রিয়" : "Live Register Shift #14 Active"}
              </span>
              <span className="text-slate-500 text-xs">•</span>
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-gold-400" />
                Dhanmondi Flagship Branch
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {isBn ? "স্বাগতম, নেক্সোরা বিজনেস ম্যানেজমেন্ট" : "NEXORA Business Executive Center"}
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
              {isBn
                ? "আপনার সকল শাখা, লাইভ পিওএস টার্মিনাল, ডাইনিং টেবিল ও কিচেন অর্ডারের রিয়েল-টাইম ওভারভিউ।"
                : "Real-time command center for enterprise sales, double-entry ledger, table turns & kitchen queues."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/pos"
              className="flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-bold text-sm shadow-xl shadow-gold-500/25 transition-all transform active:scale-95"
            >
              <Monitor className="w-4 h-4 text-navy-950" />
              {isBn ? "পিওএস টার্মিনাল খুলুন" : "Launch POS Terminal"}
            </Link>

            <Link
              href="/orders"
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-navy-800/90 hover:bg-navy-700 text-white font-semibold text-sm border border-navy-700 transition-all"
            >
              <ClipboardList className="w-4 h-4 text-gold-400" />
              {isBn ? "লাইভ অর্ডার্স" : "Live Orders"}
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Gross Sales */}
        <div className="bg-navy-900/80 backdrop-blur-sm rounded-2xl p-5 border border-navy-700/80 shadow-lg relative overflow-hidden group hover:border-gold-500/50 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "আজকের মোট বিক্রয়" : "Today Gross Sales"}
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-white mt-2">
            ৳{grossSalesToday}
          </p>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs text-emerald-400 font-bold">
            <ArrowUpRight className="w-4 h-4" />
            <span>+18.4% {isBn ? "গতকালের তুলনায়" : "vs yesterday"}</span>
          </div>
        </div>

        {/* KPI 2: Total Orders */}
        <div className="bg-navy-900/80 backdrop-blur-sm rounded-2xl p-5 border border-navy-700/80 shadow-lg relative overflow-hidden group hover:border-blue-500/50 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "আজকের মোট অর্ডার" : "Total Orders Served"}
            </span>
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-white mt-2">
            {totalOrdersToday}
          </p>
          <p className="text-xs text-slate-400 mt-2.5 font-medium">
            {isBn ? `গড় টিকেট সাইজ: ৳${avgTicket}` : `Avg ticket size: ৳${avgTicket}`}
          </p>
        </div>

        {/* KPI 3: Net Profit Margin */}
        <div className="bg-navy-900/80 backdrop-blur-sm rounded-2xl p-5 border border-navy-700/80 shadow-lg relative overflow-hidden group hover:border-gold-500/50 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "আনুমানিক নীট মুনাফা" : "Est. Net Profit"}
            </span>
            <div className="w-10 h-10 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-gold-400 mt-2">
            ৳{netProfitToday}
          </p>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs text-gold-300 font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>38.8% {isBn ? "গ্রস মার্জিন" : "Gross margin"}</span>
          </div>
        </div>

        {/* KPI 4: Table Occupancy */}
        <div className="bg-navy-900/80 backdrop-blur-sm rounded-2xl p-5 border border-navy-700/80 shadow-lg relative overflow-hidden group hover:border-purple-500/50 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "ডাইনিং টেবিল স্ট্যাটাস" : "Table Occupancy"}
            </span>
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-white mt-2">
            {activeTablesCount}
          </p>
          <p className="text-xs text-purple-300 mt-2.5 font-bold">
            77.7% {isBn ? "ডাইনিং এরিয়া অকুপাইড" : "Floor capacity active"}
          </p>
        </div>
      </div>

      {/* Live Inventory & Bazar Costing Summary */}
      <div className="bg-navy-900/70 backdrop-blur-md rounded-2xl p-5 border border-navy-700/80 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Warehouse className="w-5 h-5 text-gold-400" />
            <h2 className="text-sm sm:text-base font-bold text-white">
              {isBn ? "ইনভেন্টরি ও বাজার কস্টিং (Stock In / Out)" : "Live Inventory & Bazar Costing (Stock In / Out)"}
            </h2>
          </div>
          <Link
            href="/inventory"
            className="text-xs font-bold text-gold-400 hover:text-gold-300 flex items-center gap-1"
          >
            <span>{isBn ? "ইনভেন্টরি ও এডিট দেখুন →" : "Manage & Edit Inventory →"}</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-navy-950/70 border border-emerald-500/25">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              {isBn ? "বাজার / স্টক ইন খরচ" : "Stock In / Bazar Cost"}
            </span>
            <p className="text-xl font-extrabold text-emerald-400 mt-1">
              ৳{invStats.stockInCost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-950/70 border border-amber-500/25">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              {isBn ? "স্টক আউট / ব্যবহার খরচ" : "Stock Out / Usage Cost"}
            </span>
            <p className="text-xl font-extrabold text-amber-400 mt-1">
              ৳{invStats.stockOutCost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-950/70 border border-gold-500/25">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              {isBn ? "বর্তমান স্টক ভ্যালু" : "Current Stock Value"}
            </span>
            <p className="text-xl font-extrabold text-gold-400 mt-1">
              ৳{invStats.currentStockValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-navy-950/70 border border-purple-500/25">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              {isBn ? "পেন্ডিং বাজার রিকুইজিশন" : "Pending Bazar Requests"}
            </span>
            <p className="text-xl font-extrabold text-purple-300 mt-1">
              {invStats.pendingBazar} {isBn ? "টি" : "items"}
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Hourly Velocity Chart & Live Order Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hourly Sales Chart (2 cols) */}
        <div className="lg:col-span-2 bg-navy-900/70 backdrop-blur-md rounded-2xl p-6 border border-navy-700/80 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-gold-400" />
                {isBn ? "আজকের ঘণ্টাভিত্তিক বিক্রয় গতি (Velocity)" : "Hourly Sales Velocity Tracker"}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBn
                  ? "পিক আওয়ার রিয়েল-টাইম ট্র্যাকিং (লাঞ্চ ও ডিনার রাশ)"
                  : "Monitor rush hours to optimize staff deployment and prep tables"}
              </p>
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-navy-950/80 rounded-xl border border-navy-800 text-xs font-semibold">
              <span className="px-3 py-1 rounded-lg bg-gold-500 text-navy-950 shadow-sm">
                Today
              </span>
              <span className="px-3 py-1 rounded-lg text-slate-400">
                Peak: 7 PM
              </span>
            </div>
          </div>

          {/* Bar Chart Visualization */}
          <div className="h-56 w-full flex items-end gap-2 pt-8 pb-2 px-2 border-b border-navy-800">
            {hourlySales.map((slot, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                <div className="text-[10px] text-gold-400 font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                  ৳{(slot.amount / 1000).toFixed(1)}k
                </div>
                <div
                  style={{ height: slot.height }}
                  className="w-full max-w-[28px] rounded-t-md bg-gradient-to-t from-navy-700 via-gold-500/70 to-gold-400 group-hover:to-gold-300 transition-all shadow-sm group-hover:shadow-gold-500/30"
                />
                <span className="text-[10px] text-slate-400 font-mono mt-1">
                  {slot.hour}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="text-center p-3 rounded-xl bg-navy-950/50 border border-navy-800">
              <p className="text-[11px] text-slate-400 uppercase font-semibold">
                {isBn ? "লাঞ্চ আওয়ার পিক" : "Lunch Peak"}
              </p>
              <p className="text-sm font-bold text-white mt-0.5">12:30 PM - 2:00 PM</p>
            </div>
            <div className="text-center p-3 rounded-xl bg-navy-950/50 border border-navy-800">
              <p className="text-[11px] text-slate-400 uppercase font-semibold">
                {isBn ? "ডিনার আওয়ার পিক" : "Dinner Peak"}
              </p>
              <p className="text-sm font-bold text-gold-400 mt-0.5">7:00 PM - 9:30 PM</p>
            </div>
            <div className="text-center p-3 rounded-xl bg-navy-950/50 border border-navy-800">
              <p className="text-[11px] text-slate-400 uppercase font-semibold">
                {isBn ? "পিক আওয়ার রেভিনিউ" : "Peak Hourly Max"}
              </p>
              <p className="text-sm font-bold text-emerald-400 mt-0.5">৳10,000 / hr</p>
            </div>
          </div>
        </div>

        {/* AI Business Advisor Card (1 col) */}
        <div className="bg-gradient-to-br from-navy-900 via-navy-900 to-navy-950 rounded-2xl p-6 border border-navy-700/80 shadow-xl flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">AI Business Advisor</h3>
                  <p className="text-[11px] text-slate-400">Continuous Data Analytics</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                PRO ACTIVE
              </span>
            </div>

            <div className="bg-navy-950/80 p-4 rounded-xl border border-navy-800 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-gold-400">
                <Sparkles className="w-4 h-4 text-gold-400" />
                <span>Demand Surge Detected</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Coffee & Bakery velocity is running <strong className="text-emerald-400">+28% higher</strong> than standard Thursdays. Arabica beans inventory is estimated to deplete by 8:30 PM.
              </p>
              <div className="pt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Confidence: 94%</span>
                <span className="text-gold-400 font-semibold">Action: Check PO #104</span>
              </div>
            </div>

            <div className="bg-navy-950/80 p-4 rounded-xl border border-navy-800 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
                <Layers className="w-4 h-4 text-blue-400" />
                <span>Table Turn Efficiency</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Average dining table turnaround time is <strong>42 minutes</strong>, 8 mins faster than weekly target.
              </p>
            </div>
          </div>

          <Link
            href="/ai"
            className="w-full mt-6 py-2.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-200 border border-purple-500/30 text-xs font-bold flex items-center justify-center gap-2 transition-all"
          >
            <span>{isBn ? "সম্পূর্ণ এআই অ্যাডভাইজার খুলুন" : "Open AI Insights & Forecast"}</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Secondary Grid: Live Orders Stream & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Orders Stream (2 cols) */}
        <div className="lg:col-span-2 bg-navy-900/70 backdrop-blur-md rounded-2xl p-6 border border-navy-700/80 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-gold-400" />
              <h2 className="text-lg font-bold text-white">
                {isBn ? "লাইভ অর্ডার স্ট্রিম" : "Live Kitchen & Counter Stream"}
              </h2>
            </div>
            <Link
              href="/orders"
              className="text-xs font-bold text-gold-400 hover:text-gold-300 flex items-center gap-1"
            >
              {isBn ? "সব দেখুন" : "View All"}
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-navy-800/80">
            {recentOrders.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                {isBn ? "এখনো কোনো অর্ডার বা সেলস এন্ট্রি করা হয়নি।" : "No orders recorded yet. Start selling from POS."}
              </div>
            ) : (
              recentOrders.map((ord) => (
              <div
                key={ord.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-navy-800/30 px-3 -mx-3 rounded-xl transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-white">
                      {ord.orderNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-navy-800 text-slate-300 border border-navy-700">
                      {ord.table}
                    </span>
                    <span className="text-xs text-slate-400">• {ord.time}</span>
                  </div>
                  <p className="text-xs text-slate-300 truncate max-w-md">
                    {ord.items}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <span className="text-sm font-extrabold text-white">
                    {formatMoney(ord.total)}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      ord.status === "PREPARING"
                        ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                        : ord.status === "READY"
                        ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                        : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    }`}
                  >
                    {ord.status}
                  </span>
                </div>
              </div>
              ))
            )}
          </div>
        </div>

        {/* Top Velocity Products (1 col) */}
        <div className="bg-navy-900/70 backdrop-blur-md rounded-2xl p-6 border border-navy-700/80 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Package className="w-5 h-5 text-gold-400" />
              {isBn ? "জনপ্রিয় পণ্যসমূহ" : "Top Velocity Items"}
            </h2>
          </div>

          <div className="space-y-3">
            {topProducts.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                {isBn ? "বিক্রয় শুরু হলে এখানে জনপ্রিয় আইটেম দেখাবে।" : "Top selling items will appear here after sales."}
              </div>
            ) : (
              topProducts.map((prod, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-navy-950/60 border border-navy-800 flex items-center justify-between gap-3 hover:border-gold-500/30 transition-all"
              >
                <div>
                  <p className="text-xs font-bold text-white leading-snug">
                    {prod.name}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {prod.soldCount} sold today • {prod.category}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-extrabold text-gold-400">
                    {formatMoney(prod.revenue)}
                  </p>
                  <span className="text-[10px] font-bold text-emerald-400">
                    {prod.growth}
                  </span>
                </div>
              </div>
              ))
            )}
          </div>

          <Link
            href="/products"
            className="block text-center py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            {isBn ? "সম্পূর্ণ ক্যাটালগ দেখুন →" : "View Full Catalog & SKUs →"}
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  UtensilsCrossed,
  Users,
  Plus,
  Monitor,
  CheckCircle2,
  Sparkles,
  Layers,
  ArrowRight,
  RefreshCw,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { STORAGE_KEYS, loadCollection, saveCollection } from "@/lib/local-store";

type TableState = "AVAILABLE" | "OCCUPIED" | "RESERVED" | "CLEANING";

interface DiningTable {
  id: string;
  number: string;
  capacity: number;
  area: string;
  status: TableState;
  guestCount?: number;
  currentOrder?: string;
  seatedSince?: string;
}

const INITIAL_TABLES: DiningTable[] = [
  { id: "t-1", number: "T-01", capacity: 2, area: "Window Side", status: "AVAILABLE" },
  { id: "t-2", number: "T-02", capacity: 4, area: "Main Hall", status: "OCCUPIED", guestCount: 3, currentOrder: "ORD-1090", seatedSince: "24m ago" },
  { id: "t-3", number: "T-03", capacity: 4, area: "Main Hall", status: "RESERVED" },
  { id: "t-4", number: "T-04", capacity: 6, area: "Family Lounge", status: "OCCUPIED", guestCount: 5, currentOrder: "ORD-1092", seatedSince: "42m ago" },
  { id: "t-5", number: "T-05", capacity: 2, area: "Outdoor Patio", status: "CLEANING" },
  { id: "t-6", number: "T-06", capacity: 4, area: "Outdoor Patio", status: "AVAILABLE" },
  { id: "t-7", number: "T-07", capacity: 4, area: "Window Side", status: "AVAILABLE" },
  { id: "t-8", number: "T-08", capacity: 8, area: "Family Lounge", status: "OCCUPIED", guestCount: 7, currentOrder: "ORD-1088", seatedSince: "58m ago" },
];

const NEXT_STATE: Record<TableState, TableState> = {
  AVAILABLE: "OCCUPIED",
  OCCUPIED: "CLEANING",
  CLEANING: "AVAILABLE",
  RESERVED: "OCCUPIED",
};

export default function TablesPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";

  const [tables, setTables] = useState<DiningTable[]>([]);

  useEffect(() => {
    setTables(loadCollection<DiningTable>(STORAGE_KEYS.TABLES, INITIAL_TABLES));
  }, []);

  const saveTables = (updated: DiningTable[]) => {
    setTables(updated);
    saveCollection(STORAGE_KEYS.TABLES, updated);
  };
  const [selectedArea, setSelectedArea] = useState<string>("ALL");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newTable, setNewTable] = useState({ number: "", capacity: "4", area: "Main Hall" });

  const areas = ["ALL", "Window Side", "Main Hall", "Family Lounge", "Outdoor Patio"];

  const filteredTables = tables.filter((t) => {
    if (selectedArea === "ALL") return true;
    return t.area === selectedArea;
  });

  const cycleStatus = (id: string, current: TableState) => {
    const next = NEXT_STATE[current];
    saveTables(tables.map((t) => (t.id === id ? { ...t, status: next } : t)));
    toast.success(isBn ? `টেবিল স্ট্যাটাস: ${next}` : `Table status updated to ${next}`);
  };

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTable.number.trim()) return;

    saveTables([
      ...tables,
      {
        id: `t-${Date.now()}`,
        number: newTable.number.trim(),
        capacity: Number(newTable.capacity) || 4,
        area: newTable.area,
        status: "AVAILABLE",
      },
    ]);
    setNewTable({ number: "", capacity: "4", area: "Main Hall" });
    setIsAddOpen(false);
    toast.success(isBn ? "নতুন টেবিল যুক্ত হয়েছে" : "New table added to floor plan");
  };

  // Occupancy metrics
  const totalTables = tables.length;
  const occupiedCount = tables.filter((t) => t.status === "OCCUPIED").length;
  const availableCount = tables.filter((t) => t.status === "AVAILABLE").length;
  const reservedCount = tables.filter((t) => t.status === "RESERVED").length;
  const occupancyRate = totalTables > 0 ? Math.round((occupiedCount / totalTables) * 100) : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 flex items-center justify-center text-navy-950 shadow-lg shadow-gold-500/20">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {isBn ? "ডাইনিং টেবিল ও ফ্লোর প্ল্যান" : "Dining Tables & Floor Plan"}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {isBn
                ? "টেবিল স্ট্যাটাস পরিবর্তন, গেস্ট ট্র্যাকিং ও সরাসরি পিওএস বিলিং"
                : "Real-time table status, guest turns, area management & POS routing"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/pos"
            className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 border border-navy-700 font-bold text-xs flex items-center gap-2 transition-all"
          >
            <Monitor className="w-4 h-4 text-gold-400" />
            <span>{isBn ? "পিওএস টার্মিনাল" : "Open POS"}</span>
          </Link>

          <button
            onClick={() => setIsAddOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-extrabold text-xs shadow-lg shadow-gold-500/20 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? "+ নতুন টেবিল" : "+ Add Table"}</span>
          </button>
        </div>
      </div>

      {/* Floor Occupancy Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-slate-400">
            {isBn ? "মোট ডাইনিং টেবিল" : "Total Tables"}
          </span>
          <p className="text-2xl font-extrabold text-white mt-1">{totalTables}</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-emerald-400">
            {isBn ? "খালি / উন্মুক্ত" : "Available"}
          </span>
          <p className="text-2xl font-extrabold text-emerald-400 mt-1">{availableCount}</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-amber-400">
            {isBn ? "ব্যস্ত / চলছে" : "Occupied"}
          </span>
          <p className="text-2xl font-extrabold text-amber-400 mt-1">{occupiedCount}</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-purple-400">
            {isBn ? "ফ্লোর অকুপ্যান্সি" : "Occupancy Rate"}
          </span>
          <p className="text-2xl font-extrabold text-purple-300 mt-1">{occupancyRate}%</p>
        </div>
      </div>

      {/* Area Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {areas.map((area) => (
          <button
            key={area}
            onClick={() => setSelectedArea(area)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all",
              selectedArea === area
                ? "bg-gold-500 text-navy-950 shadow-md"
                : "bg-navy-900/80 text-slate-400 hover:text-white border border-navy-800"
            )}
          >
            {area === "ALL" ? (isBn ? "সব ফ্লোর ও এরিয়া" : "All Areas") : area}
          </button>
        ))}
      </div>

      {/* Tables Floor Plan Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filteredTables.map((table) => {
          const isOccupied = table.status === "OCCUPIED";
          const isCleaning = table.status === "CLEANING";
          const isReserved = table.status === "RESERVED";

          return (
            <div
              key={table.id}
              className={cn(
                "rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 shadow-xl",
                isOccupied
                  ? "bg-gradient-to-b from-navy-900 to-amber-950/20 border-amber-500/50"
                  : isCleaning
                  ? "bg-gradient-to-b from-navy-900 to-purple-950/20 border-purple-500/50"
                  : isReserved
                  ? "bg-gradient-to-b from-navy-900 to-blue-950/20 border-blue-500/50"
                  : "bg-navy-900/80 border-navy-700/80 hover:border-gold-500/50"
              )}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xl font-extrabold text-white">
                    {table.number}
                  </span>
                  <button
                    onClick={() => cycleStatus(table.id, table.status)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border transition-all",
                      isOccupied
                        ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                        : isCleaning
                        ? "bg-purple-500/20 text-purple-300 border-purple-500/30"
                        : isReserved
                        ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
                        : "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                    )}
                    title="Click to cycle status"
                  >
                    {table.status}
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-3">
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {table.capacity} {isBn ? "সিট" : "Seats"} • {table.area}
                  </span>
                </div>

                {isOccupied && (
                  <div className="p-2.5 rounded-xl bg-navy-950/80 border border-navy-800 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Order:</span>
                      <span className="font-mono font-bold text-gold-400">{table.currentOrder}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Guests:</span>
                      <span className="text-white font-semibold">{table.guestCount} guests</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Seated:</span>
                      <span className="text-amber-400 font-semibold">{table.seatedSince}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2 border-t border-navy-800">
                <button
                  onClick={() => cycleStatus(table.id, table.status)}
                  className="flex-1 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-xs font-bold text-slate-200 transition-all flex items-center justify-center gap-1"
                >
                  <RefreshCw className="w-3 h-3 text-gold-400" />
                  <span>{isBn ? "স্ট্যাটাস পরিবর্তন" : "Change Status"}</span>
                </button>
                <Link
                  href="/pos"
                  className="py-2 px-3 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-bold transition-all flex items-center justify-center"
                  title="Launch POS for table"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Table Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-gold-400" />
                <span>{isBn ? "নতুন ডাইনিং টেবিল যুক্ত করুন" : "Add Dining Table"}</span>
              </h3>
              <button onClick={() => setIsAddOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddTable} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "টেবিল নম্বর *" : "Table Number (e.g. T-09) *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="T-09"
                  value={newTable.number}
                  onChange={(e) => setNewTable({ ...newTable, number: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-sm focus:outline-none focus:border-gold-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "সিট ক্ষমতা (ক্যাপাসিটি)" : "Seating Capacity"}
                </label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={newTable.capacity}
                  onChange={(e) => setNewTable({ ...newTable, capacity: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "ফ্লোর এরিয়া" : "Dining Area"}
                </label>
                <select
                  value={newTable.area}
                  onChange={(e) => setNewTable({ ...newTable, area: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                >
                  <option value="Main Hall">Main Hall</option>
                  <option value="Window Side">Window Side</option>
                  <option value="Family Lounge">Family Lounge</option>
                  <option value="Outdoor Patio">Outdoor Patio</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white text-sm"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-sm font-bold shadow-lg shadow-gold-500/20"
                >
                  {isBn ? "যুক্ত করুন" : "Add to Floor Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

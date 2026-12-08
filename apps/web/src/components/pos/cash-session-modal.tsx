"use client";
import { useState } from "react";
import {
  Banknote,
  Clock,
  UserCheck,
  CheckCircle2,
  X,
  AlertTriangle,
  Receipt,
  RotateCcw,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Calculator,
  Printer,
} from "lucide-react";
import toast from "react-hot-toast";
import { formatMoney, cn } from "@/lib/utils";

export interface CashSessionData {
  id: string;
  cashierName: string;
  shiftName: "MORNING" | "EVENING" | "NIGHT" | "FULL_DAY";
  terminalName: string;
  openingFloat: number;
  cashSales: number;
  digitalSales: number;
  openedAt: string;
  openingNote?: string;
  status: "OPEN" | "CLOSED";
}

export const SHIFT_CONFIG: Record<
  CashSessionData["shiftName"],
  { en: string; bn: string; time: string; badgeClass: string }
> = {
  MORNING: {
    en: "Morning Shift",
    bn: "সকালের শিফট",
    time: "08:00 AM – 04:00 PM",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  },
  EVENING: {
    en: "Evening Shift",
    bn: "বিকালের শিফট",
    time: "04:00 PM – 11:00 PM",
    badgeClass: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  },
  NIGHT: {
    en: "Night Shift",
    bn: "রাতের শিফট",
    time: "11:00 PM – 08:00 AM",
    badgeClass: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  },
  FULL_DAY: {
    en: "Full Day Shift",
    bn: "সারাদিনের শিফট",
    time: "All Operating Hours",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
};

interface CashSessionModalProps {
  session: CashSessionData | null;
  isBn?: boolean;
  defaultCashierName?: string;
  onOpenSession: (newSession: CashSessionData) => void;
  onCloseSession: (closedSession: CashSessionData, closingFloat: number, notes?: string) => void;
  onDismiss?: () => void;
  canDismiss?: boolean;
}

export function CashSessionModal({
  session,
  isBn = false,
  defaultCashierName = "Cashier 01",
  onOpenSession,
  onCloseSession,
  onDismiss,
  canDismiss = true,
}: CashSessionModalProps) {
  // Opening Form States
  const [cashierName, setCashierName] = useState(session?.cashierName || defaultCashierName);
  const [shiftName, setShiftName] = useState<CashSessionData["shiftName"]>(
    session?.shiftName || "MORNING"
  );
  const [terminalName, setTerminalName] = useState(session?.terminalName || "Counter POS-01");
  const [openingFloat, setOpeningFloat] = useState<string>(
    session ? String(session.openingFloat) : "2000"
  );
  const [openingNote, setOpeningNote] = useState("");

  // Closing / Shift Review States
  const [isClosingMode, setIsClosingMode] = useState(false);
  const [closingCashCounted, setClosingCashCounted] = useState("");
  const [closingNote, setClosingNote] = useState("");

  const parsedOpening = Math.max(0, parseFloat(openingFloat) || 0);

  const handleStartShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashierName.trim()) {
      toast.error(isBn ? "ক্যাশিয়ারের নাম লিখুন" : "Please enter Cashier Name");
      return;
    }

    const newSession: CashSessionData = {
      id: `cs-${Date.now()}`,
      cashierName: cashierName.trim(),
      shiftName,
      terminalName: terminalName.trim() || "Counter POS-01",
      openingFloat: parsedOpening,
      cashSales: 0,
      digitalSales: 0,
      openedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      openingNote: openingNote.trim() || undefined,
      status: "OPEN",
    };

    onOpenSession(newSession);
    toast.success(
      isBn
        ? `শিফট চালু হয়েছে! শুরুর ক্যাশ: ৳${parsedOpening.toLocaleString()} (${SHIFT_CONFIG[shiftName].bn})`
        : `Shift started! Opening float: ৳${parsedOpening.toLocaleString()} (${SHIFT_CONFIG[shiftName].en})`
    );
  };

  const handleConfirmEndShift = () => {
    if (!session) return;
    const counted = parseFloat(closingCashCounted) || 0;
    onCloseSession(session, counted, closingNote);
    toast.success(
      isBn
        ? "শিফট ও ক্যাশ ড্রয়ার সমাপ্ত করা হয়েছে (Z-Report জেনারেট হয়েছে)!"
        : "Shift closed and Z-Report recorded!"
    );
  };

  const quickFloatAdd = (amount: number) => {
    const current = parseFloat(openingFloat) || 0;
    setOpeningFloat(String(current + amount));
  };

  const expectedCashInDrawer = session ? session.openingFloat + session.cashSales : 0;
  const closingCountedNum = parseFloat(closingCashCounted) || 0;
  const difference = closingCountedNum - expectedCashInDrawer;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-navy-900 border border-navy-700 rounded-3xl max-w-xl w-full p-6 space-y-6 shadow-2xl animate-in fade-in zoom-in-95 text-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-navy-800">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 text-navy-950 shadow-lg shadow-gold-500/20">
              <Banknote className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                {session
                  ? isBn
                    ? "চলমান শিফট ও ক্যাশ রেজিস্টার"
                    : "Active Shift & Cash Register"
                  : isBn
                  ? "ওপেনিং ক্যাশ ও শিফট শুরু করুন"
                  : "Open Cash Drawer & Start Shift"}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {session
                  ? isBn
                    ? "ক্যাশ ড্রয়ারে কত টাকা জমা আছে তা দেখুন বা শিফট ক্লোজ করুন"
                    : "Track drawer cash balance, cash sales, and close shift Z-Report"
                  : isBn
                  ? "POS ওপেন করার পূর্বে শুরুর ক্যাশ টাকা ও শিফট নির্ধারণ করুন"
                  : "Set cashier name, shift schedule, and opening cash float"}
              </p>
            </div>
          </div>

          {canDismiss && onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="p-2 rounded-xl hover:bg-navy-800 text-slate-400 hover:text-white transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* 1. VIEW ACTIVE SESSION & CLOSING VIEW */}
        {session ? (
          <div className="space-y-5">
            {/* Active Shift Overview Banner */}
            <div className="p-4 rounded-2xl bg-navy-800/80 border border-navy-700/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={cn(
                    "text-xs font-black px-3 py-1 rounded-full border",
                    SHIFT_CONFIG[session.shiftName].badgeClass
                  )}
                >
                  {isBn ? SHIFT_CONFIG[session.shiftName].bn : SHIFT_CONFIG[session.shiftName].en}
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1 font-mono">
                  <Clock className="w-3.5 h-3.5 text-gold-400" />
                  {isBn ? "শুরু হয়েছে:" : "Started at:"} {session.openedAt}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-xs">
                <div className="bg-navy-900/60 p-2.5 rounded-xl border border-navy-700/50">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    {isBn ? "ক্যাশিয়ার" : "Cashier"}
                  </span>
                  <span className="font-bold text-white text-sm">{session.cashierName}</span>
                </div>
                <div className="bg-navy-900/60 p-2.5 rounded-xl border border-navy-700/50">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    {isBn ? "কাউন্টার / ডিভাইস" : "Counter Terminal"}
                  </span>
                  <span className="font-bold text-white text-sm">{session.terminalName}</span>
                </div>
                <div className="bg-navy-900/60 p-2.5 rounded-xl border border-navy-700/50 col-span-2 sm:col-span-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    {isBn ? "শুরুর ক্যাশ (Float)" : "Opening Cash"}
                  </span>
                  <span className="font-black text-gold-400 text-sm">
                    {formatMoney(session.openingFloat)}
                  </span>
                </div>
              </div>
            </div>

            {/* Cash Drawer Reconciliation Ledger */}
            <div className="bg-navy-950 p-4 rounded-2xl border border-navy-800 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-navy-850">
                <span className="text-slate-400">
                  {isBn ? "১. শুরুর ক্যাশ ব্যালেন্স (Opening Float):" : "1. Opening Cash Float:"}
                </span>
                <span className="font-mono font-bold text-white">
                  {formatMoney(session.openingFloat)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-navy-850">
                <span className="text-slate-400">
                  {isBn ? "২. চলতি শিফটে ক্যাশ সেলস (Cash In):" : "2. Shift Cash Sales Collected:"}
                </span>
                <span className="font-mono font-bold text-emerald-400">
                  +{formatMoney(session.cashSales)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-navy-850">
                <span className="text-slate-400">
                  {isBn ? "৩. ডিজিটাল সেলস (Card/bKash/Nagad):" : "3. Card / bKash / Nagad Sales:"}
                </span>
                <span className="font-mono font-bold text-blue-400">
                  {formatMoney(session.digitalSales)}
                </span>
              </div>
              <div className="flex justify-between py-2 text-sm font-black border-t border-navy-700 text-gold-400">
                <span>
                  {isBn
                    ? "ক্যাশ ড্রয়ারে বর্তমান থাকা দরকার (Expected Cash):"
                    : "Expected Cash in Drawer:"}
                </span>
                <span className="font-mono text-base">{formatMoney(expectedCashInDrawer)}</span>
              </div>
            </div>

            {/* End Shift / Close Form */}
            {isClosingMode ? (
              <div className="p-4 rounded-2xl bg-red-950/20 border border-red-500/30 space-y-3">
                <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                  <Calculator className="w-4 h-4" />
                  <span>
                    {isBn
                      ? "ক্যাশ গুনে ক্লোজিং হিসাব নিশ্চিত করুন"
                      : "Count Drawer Cash to Close Shift"}
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    {isBn
                      ? "ক্যাশ ড্রয়ারে গুনে পাওয়া সর্বমোট টাকা (Counted Cash) *"
                      : "Actual Cash Counted in Drawer *"}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-gold-400 font-bold text-sm">
                      ৳
                    </span>
                    <input
                      type="number"
                      value={closingCashCounted}
                      onChange={(e) => setClosingCashCounted(e.target.value)}
                      placeholder={String(expectedCashInDrawer)}
                      className="w-full pl-8 pr-4 py-2.5 rounded-xl bg-navy-900 border border-navy-700 text-white font-mono font-bold text-base focus:outline-none focus:border-gold-500"
                    />
                  </div>
                </div>

                {closingCashCounted !== "" && (
                  <div
                    className={cn(
                      "p-2.5 rounded-xl text-xs font-bold flex items-center justify-between",
                      difference === 0
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : difference > 0
                        ? "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                        : "bg-red-500/15 text-red-400 border border-red-500/30"
                    )}
                  >
                    <span>
                      {difference === 0
                        ? isBn
                          ? "✓ ক্যাশ নিখুঁত মিলেছে (Matched)"
                          : "✓ Perfect Match (No Discrepancy)"
                        : difference > 0
                        ? isBn
                          ? `+ অতিরিক্ত ক্যাশ (Over): ৳${difference.toLocaleString()}`
                          : `+ Cash Over: ৳${difference.toLocaleString()}`
                        : isBn
                          ? `- কমতি বা ঘাটতি (Short): ৳${Math.abs(difference).toLocaleString()}`
                          : `- Cash Short: ৳${Math.abs(difference).toLocaleString()}`}
                    </span>
                    <span className="font-mono text-sm">{formatMoney(difference)}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    {isBn ? "ক্লোজিং মন্তব্য / নোট (ঐচ্ছিক)" : "Closing Notes (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={closingNote}
                    onChange={(e) => setClosingNote(e.target.value)}
                    placeholder={
                      isBn ? "যেমন: ক্যাশ ড্রয়ার ম্যানেজারকে বুঝিয়ে দেওয়া হয়েছে" : "e.g. Handed over to Manager"
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-navy-900 border border-navy-700 text-xs text-white"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsClosingMode(false)}
                    className="flex-1 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-750 text-xs font-bold text-slate-300 border border-navy-700"
                  >
                    {isBn ? "বাতিল" : "Cancel"}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmEndShift}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs shadow-lg transition-all"
                  >
                    {isBn ? "শিফট সমাপ্ত ও ড্রয়ার বন্ধ করুন" : "Confirm Close Shift"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-3">
                {onDismiss && (
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="flex-1 py-3 rounded-xl bg-navy-800 hover:bg-navy-750 text-slate-200 font-bold text-xs border border-navy-700 transition-all"
                  >
                    {isBn ? "চলমান রাখুন (POS-এ ফিরে যান)" : "Continue Selling"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsClosingMode(true);
                    setClosingCashCounted(String(expectedCashInDrawer));
                  }}
                  className="flex-1 py-3 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-black text-xs shadow-lg shadow-gold-500/20 transition-all"
                >
                  {isBn ? "শিফট সমাপ্ত / ক্যাশ ক্লোজ করুন" : "Close Shift / End Session"}
                </button>
              </div>
            )}
          </div>
        ) : (
          /* 2. OPEN NEW CASH SESSION FORM */
          <form onSubmit={handleStartShift} className="space-y-4">
            {/* Shift Picker */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-2">
                {isBn ? "শিফট নির্বাচন করুন *" : "Select Operating Shift *"}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(["MORNING", "EVENING", "NIGHT", "FULL_DAY"] as const).map((s) => {
                  const cfg = SHIFT_CONFIG[s];
                  const isSelected = shiftName === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setShiftName(s)}
                      className={cn(
                        "p-2.5 rounded-xl border text-left transition-all",
                        isSelected
                          ? "bg-gold-500/20 border-gold-500 text-gold-400 shadow-md ring-1 ring-gold-500/50"
                          : "bg-navy-800/80 border-navy-700/80 text-slate-300 hover:bg-navy-800"
                      )}
                    >
                      <p className="font-black text-xs">{isBn ? cfg.bn : cfg.en}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{cfg.time}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cashier Name & Counter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isBn ? "ক্যাশিয়ারের নাম *" : "Cashier In-Charge *"}
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={cashierName}
                    onChange={(e) => setCashierName(e.target.value)}
                    placeholder="e.g. Fatima R. / Mehedi H."
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-navy-800 border border-navy-700 text-xs font-bold text-white focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isBn ? "POS কাউন্টার / টার্মিনাল" : "Counter Terminal"}
                </label>
                <select
                  value={terminalName}
                  onChange={(e) => setTerminalName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-navy-800 border border-navy-700 text-xs font-bold text-white focus:outline-none focus:border-gold-500"
                >
                  <option value="Counter POS-01">Counter POS-01 (Main Front)</option>
                  <option value="Counter POS-02">Counter POS-02 (Barista Station)</option>
                  <option value="Express Kiosk">Express Kiosk / Takeaway</option>
                  <option value="Mobile Tablet 01">Mobile Service Tablet</option>
                </select>
              </div>
            </div>

            {/* Opening Cash Float Input */}
            <div className="p-4 rounded-2xl bg-navy-950 border border-navy-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-gold-400 flex items-center gap-1.5">
                  <Banknote className="w-4 h-4" />
                  {isBn ? "ওপেনিং ক্যাশ টাকা (শুরুর ক্যাশ ড্রয়ার ব্যালেন্স) *" : "Opening Cash Float (Initial Drawer Cash) *"}
                </label>
                <span className="text-[10px] text-slate-400">
                  {isBn ? "ড্রয়ারে থাকা খুচরা টাকা" : "Petty cash for change"}
                </span>
              </div>

              <div className="relative">
                <span className="absolute left-4 top-3 text-gold-400 font-mono font-black text-lg">
                  ৳
                </span>
                <input
                  type="number"
                  min="0"
                  step="50"
                  required
                  value={openingFloat}
                  onChange={(e) => setOpeningFloat(e.target.value)}
                  placeholder="2000"
                  className="w-full pl-9 pr-4 py-3 rounded-xl bg-navy-900 border border-navy-700 text-white font-mono font-black text-xl focus:outline-none focus:border-gold-500"
                />
              </div>

              {/* Quick Add Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] text-slate-400 font-bold mr-1">
                  {isBn ? "দ্রুত যোগ:" : "Quick add:"}
                </span>
                {[500, 1000, 2000, 5000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => quickFloatAdd(amt)}
                    className="px-2.5 py-1 rounded-lg bg-navy-800 hover:bg-gold-500 hover:text-navy-950 text-slate-300 font-mono text-[11px] font-bold border border-navy-700 transition-all"
                  >
                    +৳{amt.toLocaleString()}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setOpeningFloat("0")}
                  className="px-2 py-1 rounded-lg bg-navy-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 text-[10px] border border-navy-700"
                >
                  Clear (৳0)
                </button>
              </div>
            </div>

            {/* Note */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                {isBn ? "মন্তব্য / শিফট নোট (ঐচ্ছিক)" : "Opening Remarks (Optional)"}
              </label>
              <input
                type="text"
                value={openingNote}
                onChange={(e) => setOpeningNote(e.target.value)}
                placeholder={
                  isBn
                    ? "যেমন: ম্যানেজার থেকে ২,০০০ টাকা খুচরা নোট গ্রহণ করা হলো"
                    : "e.g. Received 2,000 BDT float from Day Manager"
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-navy-800 border border-navy-700 text-xs text-white focus:outline-none focus:border-gold-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-black text-sm shadow-xl shadow-gold-500/20 flex items-center justify-center gap-2 transition-all transform active:scale-95"
            >
              <CheckCircle2 className="w-5 h-5 text-navy-950" />
              <span>
                {isBn
                  ? `শিফট শুরু ও POS ওপেন করুন (৳${parsedOpening.toLocaleString()})`
                  : `Start Shift & Open POS (৳${parsedOpening.toLocaleString()})`}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

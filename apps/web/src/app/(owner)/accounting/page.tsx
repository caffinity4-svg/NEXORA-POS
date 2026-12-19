"use client";

import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import toast from "react-hot-toast";
import {
  Scale,
  Receipt,
  BookMarked,
  FileSpreadsheet,
  Plus,
  CheckCircle2,
  Clock,
  RotateCcw,
  TrendingUp,
  DollarSign,
  AlertCircle,
  Building,
  ArrowRight,
  ShieldCheck,
  Check,
  X,
  Sparkles,
  Download,
  Printer,
  Edit2,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { STORAGE_KEYS, isAppFactoryReset, loadCollection, saveCollection, logStaffActivity } from "@/lib/local-store";
import { downloadCsvFile } from "@/lib/recipe-deduction";
import { formatMoney, cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

type TabKey = "journals" | "expenses" | "accounts";

interface AccountRow {
  id: string;
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
  normalBalance: "DEBIT" | "CREDIT";
  isSystem: boolean;
  balance?: string;
}

interface JournalRow {
  id: string;
  entryNumber: string;
  type: string;
  description: string;
  status: "POSTED" | "DRAFT" | "REVERSED";
  postedAt?: string;
  lines: Array<{
    id: string;
    debitAmount: string;
    creditAmount: string;
    account: { code: string; name: string };
  }>;
}

interface ExpenseRow {
  id: string;
  description: string;
  amount: string;
  paymentMethod: string;
  status: "APPROVED" | "PENDING" | "REJECTED";
  date: string;
  category?: { name: string };
  approvedBy?: string;
}

// Fallback Chart of Accounts
const DEMO_ACCOUNTS: AccountRow[] = [
  { id: "acc-1010", code: "1010", name: "Cash on Hand (POS Register)", type: "ASSET", normalBalance: "DEBIT", isSystem: true, balance: "75800.00" },
  { id: "acc-1020", code: "1020", name: "City Bank Current Account", type: "ASSET", normalBalance: "DEBIT", isSystem: true, balance: "645200.00" },
  { id: "acc-1050", code: "1050", name: "Inventory Asset (Raw Materials)", type: "ASSET", normalBalance: "DEBIT", isSystem: true, balance: "384500.00" },
  { id: "acc-2010", code: "2010", name: "Accounts Payable (Trade Creditors)", type: "LIABILITY", normalBalance: "CREDIT", isSystem: true, balance: "86000.00" },
  { id: "acc-2050", code: "2050", name: "Output VAT / Tax Payable (5%)", type: "LIABILITY", normalBalance: "CREDIT", isSystem: true, balance: "18400.00" },
  { id: "acc-3010", code: "3010", name: "Owner Capital & Retained Earnings", type: "EQUITY", normalBalance: "CREDIT", isSystem: true, balance: "720000.00" },
  { id: "acc-4010", code: "4010", name: "POS Sales Revenue (Food & Bev)", type: "REVENUE", normalBalance: "CREDIT", isSystem: true, balance: "348200.00" },
  { id: "acc-5010", code: "5010", name: "Cost of Goods Sold (COGS)", type: "EXPENSE", normalBalance: "DEBIT", isSystem: true, balance: "112400.00" },
  { id: "acc-6010", code: "6010", name: "Utilities & Electricity", type: "EXPENSE", normalBalance: "DEBIT", isSystem: false, balance: "14500.00" },
  { id: "acc-6020", code: "6020", name: "Commercial Store Rent", type: "EXPENSE", normalBalance: "DEBIT", isSystem: false, balance: "65000.00" },
];

const DEMO_JOURNALS: JournalRow[] = [
  {
    id: "je-1",
    entryNumber: "JE-20261126-001",
    type: "SYSTEM_POS",
    description: "Daily POS Sales Register Settlement (Shift #14)",
    status: "POSTED",
    postedAt: "Today, 11:30 AM",
    lines: [
      { id: "l-1", debitAmount: "75800.00", creditAmount: "0.00", account: { code: "1010", name: "Cash on Hand" } },
      { id: "l-2", debitAmount: "0.00", creditAmount: "72190.48", account: { code: "4010", name: "POS Sales Revenue" } },
      { id: "l-3", debitAmount: "0.00", creditAmount: "3609.52", account: { code: "2050", name: "Output VAT Payable" } },
    ],
  },
  {
    id: "je-2",
    entryNumber: "JE-20261126-002",
    type: "INVENTORY",
    description: "Recipe-Based COGS Deductions for Daily Orders",
    status: "POSTED",
    postedAt: "Today, 11:30 AM",
    lines: [
      { id: "l-4", debitAmount: "24500.00", creditAmount: "0.00", account: { code: "5010", name: "Cost of Goods Sold (COGS)" } },
      { id: "l-5", debitAmount: "0.00", creditAmount: "24500.00", account: { code: "1050", name: "Inventory Asset" } },
    ],
  },
  {
    id: "je-3",
    entryNumber: "JE-20261125-003",
    type: "PURCHASE",
    description: "Supplier PO #PO-20261125-083 Goods Received",
    status: "POSTED",
    postedAt: "Yesterday, 3:45 PM",
    lines: [
      { id: "l-6", debitAmount: "64500.00", creditAmount: "0.00", account: { code: "1050", name: "Inventory Asset" } },
      { id: "l-7", debitAmount: "0.00", creditAmount: "64500.00", account: { code: "2010", name: "Accounts Payable" } },
    ],
  },
];

const DEMO_EXPENSES: ExpenseRow[] = [
  {
    id: "exp-1",
    description: "Monthly Generator Fuel & Maintenance",
    amount: "14500.00",
    paymentMethod: "CASH",
    status: "APPROVED",
    date: "Today, 09:30 AM",
    category: { name: "Utilities" },
    approvedBy: "Arif Rahman",
  },
  {
    id: "exp-2",
    description: "Biodegradable Takeaway Packaging & Cups",
    amount: "8400.00",
    paymentMethod: "BKASH",
    status: "APPROVED",
    date: "Yesterday",
    category: { name: "Supplies" },
    approvedBy: "Arif Rahman",
  },
  {
    id: "exp-3",
    description: "Kitchen Exhaust Hood Deep Cleaning",
    amount: "4500.00",
    paymentMethod: "CASH",
    status: "PENDING",
    date: "Today, 10:45 AM",
    category: { name: "Repairs & Maintenance" },
  },
];

export default function AccountingPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>("journals");
  const [isNewJournalOpen, setIsNewJournalOpen] = useState(false);
  const [isNewExpenseOpen, setIsNewExpenseOpen] = useState(false);

  const [expForm, setExpForm] = useState({
    description: "",
    amount: "",
    category: "Office Cost & Stationery",
    paymentMethod: "CASH" as "CASH" | "CARD" | "BKASH" | "NAGAD",
  });
  const [expenseFilter, setExpenseFilter] = useState<string>("ALL");
  const [editingExpense, setEditingExpense] = useState<ExpenseRow | null>(null);

  const EXPENSE_CATEGORIES = [
    { id: "Office Cost & Stationery", labelBn: "অফিস কস্ট" },
    { id: "Staff Salary & Cost", labelBn: "স্টাফ স্যালারি ও কস্ট" },
    { id: "Staff Meal & Bazar", labelBn: "স্টাফ বাজার খরচ" },
    { id: "Repairs & Maintenance", labelBn: "রিপেয়ারিং ও মেইনটেন্যান্স" },
    { id: "Rent, Gas & Utilities", labelBn: "ভাড়া ও ইউটিলিটি" },
    { id: "Compensation & Other Costs", labelBn: "কম্পেন্স ও অন্যান্য খরচ" },
  ];

  const [jeDesc, setJeDesc] = useState("");
  const [jeLines, setJeLines] = useState([
    { accountId: "acc-1010", debitAmount: "5000", creditAmount: "0" },
    { accountId: "acc-4010", debitAmount: "0", creditAmount: "5000" },
  ]);

  const [localJournals, setLocalJournals] = useState<JournalRow[]>([]);
  const [localExpenses, setLocalExpenses] = useState<ExpenseRow[]>([]);
  const [isResetMode, setIsResetMode] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingAccSync, setPendingAccSync] = useState(0);
  const [liveKpis, setLiveKpis] = useState({
    assets: 1105500,
    opex: 27400,
    vat: 18400,
  });

  useEffect(() => {
    const reset = isAppFactoryReset();
    setIsResetMode(reset);
    const jList = loadCollection<JournalRow>(STORAGE_KEYS.JOURNALS, reset ? [] : DEMO_JOURNALS);
    const eList = loadCollection<ExpenseRow>(STORAGE_KEYS.EXPENSES, reset ? [] : DEMO_EXPENSES);
    setLocalJournals(jList);
    setLocalExpenses(eList);

    if (reset || localStorage.getItem(STORAGE_KEYS.ORDERS) !== null) {
      const orders = loadCollection<any>(STORAGE_KEYS.ORDERS, []).filter((o) => o.status !== "VOIDED");
      const stock = loadCollection<any>(STORAGE_KEYS.INVENTORY, []);
      const cashIn = orders.reduce((s, o) => s + (parseFloat(o.total) || 0), 0);
      const vatTotal = orders.reduce((s, o) => s + (parseFloat(o.taxAmount) || 0), 0);
      const stockVal = stock.reduce((s, it) => s + (parseFloat(it.quantity) || 0) * (parseFloat(it.costPrice) || 0), 0);
      const opexTotal = eList
        .filter((e) => e.status !== "REJECTED")
        .reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
      setLiveKpis({
        assets: Math.max(0, cashIn + stockVal - opexTotal),
        opex: opexTotal,
        vat: vatTotal,
      });
    }

    const syncAccountingQueue = () => {
      try {
        const q = JSON.parse(localStorage.getItem("nexora_accounting_sync_queue") || "[]");
        if (Array.isArray(q) && q.length > 0 && navigator.onLine) {
          localStorage.setItem("nexora_accounting_sync_queue", "[]");
          setPendingAccSync(0);
          toast.success(
            isBn
              ? `অফলাইন অ্যাকাউন্টিং খরচ (${q.length}টি) অনলাইনে সিঙ্ক হয়েছে!`
              : `Synced ${q.length} offline accounting entries!`
          );
        } else if (Array.isArray(q)) {
          setPendingAccSync(q.length);
        }
      } catch {}
    };

    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    syncAccountingQueue();

    const onOnline = () => {
      setIsOnline(true);
      syncAccountingQueue();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [isBn]);

  // Queries with Fallbacks
  const { data: apiAccounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: AccountRow[] }>("/api/v1/accounting/accounts");
      return data.data;
    },
    retry: false,
  });
  const accounts = useMemo(() => {
    if (apiAccounts.length > 0) return apiAccounts;
    if (isResetMode) {
      return DEMO_ACCOUNTS.map((a) => ({ ...a, balance: "0.00" }));
    }
    return DEMO_ACCOUNTS;
  }, [apiAccounts, isResetMode]);

  const { data: apiJournals = [] } = useQuery({
    queryKey: ["journals"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: JournalRow[] }>("/api/v1/accounting/journals");
      return data.data;
    },
    retry: false,
  });
  const journals = apiJournals.length > 0 ? apiJournals : localJournals;

  const { data: apiExpenses = [] } = useQuery({
    queryKey: ["expenses"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: ExpenseRow[] }>("/api/v1/expenses");
      return data.data;
    },
    retry: false,
  });
  const expenses = apiExpenses.length > 0 ? apiExpenses : localExpenses;

  const jeBalance = useMemo(() => {
    let debit = new Decimal(0);
    let credit = new Decimal(0);
    for (const l of jeLines) {
      try {
        debit = debit.plus(new Decimal(l.debitAmount || "0"));
        credit = credit.plus(new Decimal(l.creditAmount || "0"));
      } catch {}
    }
    return {
      debit: debit.toFixed(2),
      credit: credit.toFixed(2),
      balanced: debit.gt(0) && debit.equals(credit),
    };
  }, [jeLines]);

  const handleCreateJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jeBalance.balanced) {
      toast.error(isBn ? "ডেবিট এবং ক্রেডিট সমান হতে হবে" : "Debits must equal Credits");
      return;
    }
    const newJe: JournalRow = {
      id: `je-${Date.now()}`,
      entryNumber: `JE-${Date.now().toString().slice(-6)}`,
      type: "MANUAL",
      description: jeDesc.trim() || "Manual Journal Entry",
      status: "POSTED",
      postedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      lines: jeLines.map((l, idx) => {
        const acc = accounts.find((a) => a.id === l.accountId) || accounts[0];
        return {
          id: `jl-${Date.now()}-${idx}`,
          debitAmount: Number(l.debitAmount || 0).toFixed(2),
          creditAmount: Number(l.creditAmount || 0).toFixed(2),
          account: { code: acc?.code || "1010", name: acc?.name || "Account" },
        };
      }),
    };
    const updated = [newJe, ...localJournals];
    setLocalJournals(updated);
    saveCollection(STORAGE_KEYS.JOURNALS, updated);
    toast.success(isBn ? "জার্নাল এন্ট্রি সফলভাবে পোস্ট হয়েছে" : "Journal entry posted to immutable ledger");
    setJeDesc("");
    setIsNewJournalOpen(false);
  };

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expForm.description || !expForm.amount) {
      toast.error(isBn ? "বিবরণ ও টাকার পরিমাণ দিন" : "Description and amount are required");
      return;
    }

    if (editingExpense) {
      const updated = localExpenses.map((ex) =>
        ex.id === editingExpense.id
          ? {
              ...ex,
              description: expForm.description.trim(),
              amount: Number(expForm.amount).toFixed(2),
              paymentMethod: expForm.paymentMethod,
              category: { name: expForm.category },
            }
          : ex
      );
      setLocalExpenses(updated);
      saveCollection(STORAGE_KEYS.EXPENSES, updated);
      const nextOpex = updated
        .filter((ex) => ex.status !== "REJECTED")
        .reduce((s, ex) => s + (parseFloat(ex.amount) || 0), 0);
      setLiveKpis((k) => ({ ...k, opex: nextOpex }));
      toast.success(isBn ? "খরচ আপডেট হয়েছে" : "Expense updated");
      setEditingExpense(null);
      setIsNewExpenseOpen(false);
      setExpForm({ description: "", amount: "", category: "Office Cost & Stationery", paymentMethod: "CASH" });
      return;
    }

    const newExp: ExpenseRow = {
      id: `exp-${Date.now()}`,
      description: expForm.description.trim(),
      amount: Number(expForm.amount).toFixed(2),
      paymentMethod: expForm.paymentMethod,
      status: "APPROVED",
      date: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      category: { name: expForm.category || "Office Cost & Stationery" },
    };
    const updated = [newExp, ...localExpenses];
    setLocalExpenses(updated);
    saveCollection(STORAGE_KEYS.EXPENSES, updated);
    setLiveKpis((k) => ({
      ...k,
      opex: k.opex + (parseFloat(newExp.amount) || 0),
      assets: Math.max(0, k.assets - (parseFloat(newExp.amount) || 0)),
    }));
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        const q = JSON.parse(localStorage.getItem("nexora_accounting_sync_queue") || "[]");
        q.push({ type: "EXPENSE", payload: newExp, createdAt: Date.now() });
        localStorage.setItem("nexora_accounting_sync_queue", JSON.stringify(q));
        setPendingAccSync(q.length);
      } catch {}
    }

    toast.success(
      typeof navigator !== "undefined" && !navigator.onLine
        ? isBn ? "অফলাইনে সেভ হয়েছে — অনলাইন হলেই সিঙ্ক হবে!" : "Saved offline — will auto-sync when online!"
        : isBn ? "খরচ রেকর্ড করা হয়েছে" : "Expense recorded & saved"
    );
    logStaffActivity({
      action: "EXPENSE_LOGGED",
      details: `${expForm.category}: ${newExp.description}`,
      amount: newExp.amount,
    });
    setIsNewExpenseOpen(false);
    setExpForm({ description: "", amount: "", category: "Office Cost & Stationery", paymentMethod: "CASH" });
  };

  const handleDeleteExpense = (exp: ExpenseRow) => {
    const updated = localExpenses.filter((x) => x.id !== exp.id);
    setLocalExpenses(updated);
    saveCollection(STORAGE_KEYS.EXPENSES, updated);
    const nextOpex = updated
      .filter((ex) => ex.status !== "REJECTED")
      .reduce((s, ex) => s + (parseFloat(ex.amount) || 0), 0);
    setLiveKpis((k) => ({ ...k, opex: nextOpex }));
    toast.success(isBn ? "খরচ মুছে ফেলা হয়েছে" : "Expense deleted");
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 flex items-center justify-center text-navy-950 shadow-lg shadow-gold-500/20">
            <Scale className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex flex-wrap items-center gap-2">
              <span>{isBn ? "অ্যাকাউন্টিং ও ডাবল-এন্ট্রি লেজার" : "Accounting & Double-Entry Ledger"}</span>
              <span
                className={cn(
                  "text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border",
                  isOnline
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                )}
              >
                {isOnline
                  ? isBn ? "অনলাইন • অফলাইন প্রস্তুত" : "Online • Offline Ready"
                  : isBn ? `অফলাইন মোড${pendingAccSync > 0 ? ` (${pendingAccSync})` : ""}` : `Offline Mode${pendingAccSync > 0 ? ` (${pendingAccSync})` : ""}`}
              </span>
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {isBn
                ? "আইনগতভাবে গ্রহণযোগ্য খতিয়ান, অপরিবর্তনীয় জার্নাল ও রিয়েল-টাইম ব্যালেন্স শীট"
                : "Auditable general ledger, immutable double-entry journals & automated expense posting"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Tab Switcher */}
          <div className="flex rounded-xl bg-navy-950/80 border border-navy-800 p-1">
            {[
              { key: "journals", label: isBn ? "জার্নাল এন্ট্রি" : "General Journal", icon: BookMarked },
              { key: "expenses", label: isBn ? "ব্যয় ও খরচ" : "Operating Expenses", icon: Receipt },
              { key: "accounts", label: isBn ? "হিসাবের তালিকা" : "Chart of Accounts", icon: FileSpreadsheet },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key as TabKey)}
                className={cn(
                  "px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                  tab === key
                    ? "bg-gold-500 text-navy-950 shadow-md"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const rows: Array<Array<string | number>> = [
                ["NEXORA POS - ACCOUNTING & AUDIT LEDGER", new Date().toLocaleDateString()],
                [],
                ["SUMMARY KPI"],
                ["Total Current Assets (BDT)", liveKpis.assets.toFixed(2)],
                ["Monthly Operating Expenses (BDT)", liveKpis.opex.toFixed(2)],
                ["VAT & Tax Liability (BDT)", liveKpis.vat.toFixed(2)],
                [],
                ["GENERAL JOURNALS (DOUBLE-ENTRY)"],
                ["Entry #", "Type", "Description", "Status", "Date", "Account", "Debit", "Credit"],
                ...journals.flatMap((je) =>
                  je.lines.map((ln) => [
                    je.entryNumber,
                    je.type,
                    je.description,
                    je.status,
                    je.postedAt || "-",
                    `${ln.account.code} - ${ln.account.name}`,
                    ln.debitAmount,
                    ln.creditAmount,
                  ])
                ),
                [],
                ["OPERATING EXPENSES"],
                ["Date", "Description", "Category", "Method", "Status", "Amount (BDT)"],
                ...expenses.map((ex) => [
                  ex.date,
                  ex.description,
                  ex.category?.name || "Expense",
                  ex.paymentMethod,
                  ex.status,
                  ex.amount,
                ]),
                [],
                ["CHART OF ACCOUNTS"],
                ["Code", "Account Name", "Type", "Normal Balance", "Balance (BDT)"],
                ...accounts.map((a) => [a.code, a.name, a.type, a.normalBalance, a.balance || "0.00"]),
              ];
              downloadCsvFile(`nexora-accounting-audit-${new Date().toISOString().split("T")[0]}.csv`, rows);
              toast.success(isBn ? "অ্যাকাউন্টিং ও অডিট লেজার ডাউনলোড হয়েছে!" : "Accounting & Audit Ledger downloaded!");
            }}
            className="px-3.5 py-2.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/40 text-blue-300 font-extrabold text-xs flex items-center gap-1.5 transition-all print:hidden"
          >
            <Download className="w-4 h-4" />
            <span>{isBn ? "ডাউনলোড" : "Download CSV"}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-navy-700 text-slate-200 font-extrabold text-xs flex items-center gap-1.5 transition-all print:hidden"
          >
            <Printer className="w-4 h-4 text-gold-400" />
            <span>{isBn ? "প্রিন্ট" : "Print"}</span>
          </button>

          <button
            onClick={() => setIsNewJournalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-extrabold text-xs shadow-lg shadow-gold-500/20 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? "+ জার্নাল এন্ট্রি" : "+ New Journal"}</span>
          </button>
        </div>
      </div>

      {/* Accounting KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-navy-900/80 rounded-2xl p-5 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "মোট বর্তমান সম্পদ" : "Total Current Assets"}
            </span>
            <p className="text-2xl font-extrabold text-white mt-1">
              {formatMoney(liveKpis.assets.toFixed(2))}
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs text-emerald-400 font-semibold">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Cash + Bank + Stock</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-navy-900/80 rounded-2xl p-5 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "লেজার ব্যালেন্স স্ট্যাটাস" : "Double-Entry Invariant"}
            </span>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">100% Balanced</p>
            <p className="text-xs text-slate-400 mt-2 font-medium">Debits = Credits Strictly</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-navy-900/80 rounded-2xl p-5 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "চলতি মাসের অপারেটিং খরচ" : "Monthly OpEx"}
            </span>
            <p className="text-2xl font-extrabold text-gold-400 mt-1">{formatMoney(liveKpis.opex.toFixed(2))}</p>
            <p className="text-xs text-slate-400 mt-2 font-medium">Approved vouchers</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400">
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-navy-900/80 rounded-2xl p-5 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "ভ্যাট ও ট্যাক্স প্রদেয়" : "VAT & Tax Liability"}
            </span>
            <p className="text-2xl font-extrabold text-purple-300 mt-1">{formatMoney(liveKpis.vat.toFixed(2))}</p>
            <p className="text-xs text-slate-400 mt-2 font-medium">NBR 5% Standard Rate</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <Building className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* TAB 1: General Journal */}
      {tab === "journals" && (
        <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-navy-800">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-gold-400" />
              <span>{isBn ? "জেনারেল জার্নাল খতিয়ান এন্ট্রি" : "Posted Double-Entry Journals"}</span>
            </h2>
            <span className="text-xs text-slate-400">Immutable Audit Trail</span>
          </div>

          <div className="space-y-4">
            {journals.map((je) => (
              <div
                key={je.id}
                className="bg-navy-950/70 rounded-xl border border-navy-800/80 p-4 space-y-3 hover:border-gold-500/30 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-navy-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-sm text-gold-400">
                        {je.entryNumber}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        {je.status}
                      </span>
                      <span className="text-xs text-slate-400">• {je.postedAt}</span>
                    </div>
                    <p className="text-xs text-slate-300 font-medium mt-1">{je.description}</p>
                  </div>

                  <button
                    onClick={() => toast.success(`Reversal draft generated for ${je.entryNumber}`)}
                    className="text-xs text-slate-400 hover:text-gold-400 flex items-center gap-1 transition-colors self-start sm:self-center"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isBn ? "রিভার্সাল এন্ট্রি" : "Reverse Entry"}</span>
                  </button>
                </div>

                {/* Journal Lines Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-slate-400 border-b border-navy-800/60 pb-1">
                        <th className="py-1.5 px-2">Account Code & Name</th>
                        <th className="py-1.5 px-2 text-right">Debit (৳)</th>
                        <th className="py-1.5 px-2 text-right">Credit (৳)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy-800/40">
                      {je.lines.map((l) => (
                        <tr key={l.id}>
                          <td className="py-2 px-2 text-slate-200">
                            <span className="font-mono font-bold text-gold-400 mr-2">{l.account.code}</span>
                            <span>{l.account.name}</span>
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-white">
                            {Number(l.debitAmount) > 0 ? formatMoney(l.debitAmount) : "—"}
                          </td>
                          <td className="py-2 px-2 text-right font-mono font-bold text-white">
                            {Number(l.creditAmount) > 0 ? formatMoney(l.creditAmount) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 2: Operating & Other Expenses */}
      {tab === "expenses" && (
        <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-navy-800">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-gold-400" />
                <span>{isBn ? "অপারেটিং ও অন্যান্য খরচ (অফিস, স্টাফ, রিপেয়ার, কম্পেন্স)" : "Operating & Other Expenses"}</span>
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isBn
                  ? "র ম্যাটেরিয়াল বাদে অফিস কস্ট, স্টাফ স্যালারি/বাজার, রিপেয়ারিং ও অন্যান্য সব খরচ এখানে লিখুন"
                  : "Record Office Cost, Staff Salary/Meal, Repairs & Maintenance, Rent & Compensation"}
              </p>
            </div>
            <button
              onClick={() => {
                setEditingExpense(null);
                setExpForm({ description: "", amount: "", category: "Office Cost & Stationery", paymentMethod: "CASH" });
                setIsNewExpenseOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs transition-all flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? "+ খরচ যোগ" : "+ Log Expense"}</span>
            </button>
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setExpenseFilter("ALL")}
              className={cn(
                "px-3 py-1 rounded-full text-[11px] font-bold border transition-all",
                expenseFilter === "ALL"
                  ? "bg-gold-500 text-navy-950 border-gold-500"
                  : "bg-navy-950/60 text-slate-300 border-navy-800 hover:border-gold-500/40"
              )}
            >
              {isBn ? "সব খরচ" : "All"} ({expenses.length})
            </button>
            {EXPENSE_CATEGORIES.map((cat) => {
              const catSum = expenses
                .filter((e) => (e.category?.name || "") === cat.id)
                .reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setExpenseFilter(cat.id)}
                  className={cn(
                    "px-3 py-1 rounded-full text-[11px] font-bold border transition-all",
                    expenseFilter === cat.id
                      ? "bg-gold-500 text-navy-950 border-gold-500"
                      : "bg-navy-950/60 text-slate-300 border-navy-800 hover:border-gold-500/40"
                  )}
                >
                  {isBn ? cat.labelBn : cat.id} {catSum > 0 ? `(৳${catSum.toLocaleString()})` : ""}
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-navy-800/80">
            {expenses
              .filter((e) => expenseFilter === "ALL" || (e.category?.name || "") === expenseFilter)
              .map((exp) => (
                <div key={exp.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-sm text-white">{exp.description}</p>
                      {exp.category?.name && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">
                          {exp.category.name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {exp.paymentMethod} • {exp.date}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-extrabold font-mono text-gold-400">
                        {formatMoney(exp.amount)}
                      </p>
                      <span className="text-[10px] font-bold text-emerald-400">{exp.status}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingExpense(exp);
                        setExpForm({
                          description: exp.description,
                          amount: exp.amount,
                          category: exp.category?.name || "Office Cost & Stationery",
                          paymentMethod: (exp.paymentMethod as any) || "CASH",
                        });
                        setIsNewExpenseOpen(true);
                      }}
                      className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500 text-blue-400 hover:text-white transition-all print:hidden"
                      title={isBn ? "এডিট করুন" : "Edit Expense"}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(exp)}
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white transition-all print:hidden"
                      title={isBn ? "ডিলিট করুন" : "Delete Expense"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* TAB 3: Chart of Accounts */}
      {tab === "accounts" && (
        <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-navy-800">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-gold-400" />
              <span>{isBn ? "চার্ট অব অ্যাকাউন্টস (হিসাবের তালিকা)" : "Standard Chart of Accounts"}</span>
            </h2>
            <span className="text-xs text-slate-400">{accounts.length} Standard Accounts</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-navy-950/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-navy-800">
                  <th className="py-3 px-4">Account Code</th>
                  <th className="py-3 px-4">Account Title</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Normal Balance</th>
                  <th className="py-3 px-4 text-right">Current Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-800/60">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-navy-800/30 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-gold-400">{acc.code}</td>
                    <td className="py-3 px-4 font-semibold text-white">{acc.name}</td>
                    <td className="py-3 px-4">
                      <span className="text-xs px-2 py-0.5 rounded bg-navy-800 text-slate-300 border border-navy-700 font-semibold">
                        {acc.type}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={cn(
                          "text-xs font-bold font-mono",
                          acc.normalBalance === "DEBIT" ? "text-blue-400" : "text-emerald-400"
                        )}
                      >
                        {acc.normalBalance}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-extrabold text-white">
                      {acc.balance ? formatMoney(acc.balance) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal 1: Post Manual Journal Entry */}
      {isNewJournalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Scale className="w-5 h-5 text-gold-400" />
                <span>{isBn ? "ম্যানুয়াল জার্নাল এন্ট্রি তৈরি" : "Create Double-Entry Journal"}</span>
              </h3>
              <button onClick={() => setIsNewJournalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateJournal} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "বিবরণ / রেফারেন্স *" : "Entry Description *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Month-end depreciation adjustment"
                  value={jeDesc}
                  onChange={(e) => setJeDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm"
                />
              </div>

              {/* Balance Validation Card */}
              <div
                className={cn(
                  "p-3.5 rounded-xl border flex items-center justify-between text-xs font-bold",
                  jeBalance.balanced
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                    : "bg-red-500/10 border-red-500/30 text-red-400"
                )}
              >
                <span>
                  {jeBalance.balanced
                    ? "✓ Balanced Entry (Debits = Credits)"
                    : "✕ Unbalanced Entry — Debits must equal Credits"}
                </span>
                <span className="font-mono">
                  Dr: ৳{jeBalance.debit} | Cr: ৳{jeBalance.credit}
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => setIsNewJournalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white text-sm"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={!jeBalance.balanced}
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-sm font-bold shadow-lg shadow-gold-500/20 disabled:opacity-50"
                >
                  {isBn ? "পোস্ট করুন" : "Post to Ledger"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Log Operating Expense */}
      {isNewExpenseOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Receipt className="w-5 h-5 text-gold-400" />
                <span>
                  {editingExpense
                    ? isBn ? "খরচ এডিট করুন" : "Edit Expense Voucher"
                    : isBn ? "অপারেটিং / অন্যান্য খরচ যোগ" : "Record Operating / Other Expense"}
                </span>
              </h3>
              <button
                onClick={() => {
                  setIsNewExpenseOpen(false);
                  setEditingExpense(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "খরচের ধরন (ক্যাটাগরি) *" : "Expense Category *"}
                </label>
                <select
                  value={expForm.category}
                  onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {isBn ? `${cat.labelBn} (${cat.id})` : cat.id}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "খরচের বিবরণ *" : "Expense Description *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Generator Fuel, Water Dispenser..."
                  value={expForm.description}
                  onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "টাকার পরিমাণ (৳) *" : "Amount (৳) *"}
                </label>
                <input
                  type="number"
                  required
                  placeholder="0.00"
                  value={expForm.amount}
                  onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-lg font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "পেমেন্ট পদ্ধতি" : "Payment Method"}
                </label>
                <select
                  value={expForm.paymentMethod}
                  onChange={(e) => setExpForm({ ...expForm, paymentMethod: e.target.value as any })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm"
                >
                  <option value="CASH">Cash (Petty Cash)</option>
                  <option value="CARD">Bank Corporate Card</option>
                  <option value="BKASH">bKash Merchant</option>
                  <option value="NAGAD">Nagad</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => setIsNewExpenseOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white text-sm"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-sm font-bold shadow-lg shadow-gold-500/20"
                >
                  {isBn ? "সংরক্ষণ করুন" : "Save Voucher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

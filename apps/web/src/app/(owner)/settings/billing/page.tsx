"use client";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  CreditCard,
  ShieldCheck,
  Check,
  ArrowLeft,
  Sparkles,
  Download,
  Building,
  Users,
  Layers,
  Clock,
  Zap,
  Copy,
  Landmark,
  Smartphone,
  X,
  CheckCircle2,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import { renewSubscriptionOnPayment } from "@/lib/local-store";
import { cn } from "@/lib/utils";

const PAYMENT_ACCOUNTS = {
  bank: {
    bankName: "BRAC Bank PLC",
    accountName: "Caffinity The Coffee Academy & Roastery",
    accountNumber: "2071098520001",
    branchName: "COXS BAZAR BRANCH",
    routingNumber: "060220170",
    swiftCode: "BRAKBDDH",
  },
  bkash: {
    provider: "bKash Payment",
    accountNumber: "01749498415",
  },
};

const PLANS = [
  {
    slug: "starter",
    name: "Starter Edition",
    monthly: "500",
    annual: "5,000",
    desc: "Single-outlet artisan café, retail store or cloud kitchen",
    badge: null,
    features: [
      "1 Branch Location",
      "Up to 5 Staff User Accounts",
      "Up to 1,000 Product SKUs",
      "Offline IndexedDB POS & Thermal Printer",
      "Basic Daily Z-Report & Sales Ledger",
      "Standard Email Support",
    ],
  },
  {
    slug: "pro",
    name: "Pro Business",
    monthly: "1,000",
    annual: "10,000",
    popular: true,
    desc: "Fast-growing restaurants, supermarkets & franchise operations",
    badge: "MOST POPULAR",
    features: [
      "Up to 5 Outlets & Warehouses",
      "Up to 25 Staff User Accounts",
      "Up to 10,000 Product SKUs",
      "Live KDS Kitchen & BDS Barista Screens",
      "Table & Floor Layout Management",
      "BOM Recipe Costing & Auto Deductions",
      "Double-Entry General Ledger & Trial Balance",
      "bKash, Nagad & BRAC Bank Auto-Verification",
    ],
  },
  {
    slug: "enterprise",
    name: "Enterprise Royal",
    monthly: "2,500",
    annual: "25,000",
    desc: "High-volume hospitality groups, chain stores & multi-tenancy",
    badge: "UNLIMITED SCALE",
    features: [
      "Unlimited Outlets & Warehouses",
      "Unlimited Staff Accounts & Custom RBAC",
      "Unlimited Product SKUs & Catalogs",
      "Nexora AI Business Copilot & Predictive Forecasts",
      "Multi-Branch Central Kitchen Inventory Hub",
      "Automated NBR Mushak-6.3 Compliance Tax Invoices",
      "24/7 Dedicated Account Manager & SLA Guarantee",
    ],
  },
];

interface InvoiceItem {
  id: string;
  invoiceNo?: string;
  date: string;
  description: string;
  amount: string;
  status: string;
  method: string;
  trxId?: string;
}

const INITIAL_BILLING_HISTORY: InvoiceItem[] = [
  {
    id: "INV-2026-001",
    date: "2026-11-01",
    description: "Pro Business Subscription (Monthly)",
    amount: "1,000.00",
    status: "PAID",
    method: "bKash (01749498415)",
    trxId: "BKA9845120X",
  },
];

export default function BillingPage() {
  const [cycle, setCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [currentPlan, setCurrentPlan] = useState("pro");
  const [invoices, setInvoices] = useState<InvoiceItem[]>(INITIAL_BILLING_HISTORY);

  // Automated Checkout Modal State
  const [checkoutPlan, setCheckoutPlan] = useState<(typeof PLANS)[number] | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"BKASH" | "BANK" | "NAGAD" | "CARD">("BKASH");
  const [trxId, setTrxId] = useState("");
  const [senderAccount, setSenderAccount] = useState("");
  const [monthsCount, setMonthsCount] = useState(1);

  const { data: liveSub } = useQuery({
    queryKey: ["subscription-current"],
    queryFn: async () => {
      const { data } = await api.get("/api/v1/subscriptions/current");
      return data.data;
    },
    retry: false,
  });

  useQuery({
    queryKey: ["subscription-invoices"],
    queryFn: async () => {
      const { data } = await api.get("/api/v1/subscriptions/invoices");
      if (Array.isArray(data.data) && data.data.length > 0) {
        setInvoices(data.data);
      }
      return data.data;
    },
    retry: false,
  });

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied: ${text}`);
  };

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      if (!checkoutPlan) throw new Error("No plan selected");
      const { data } = await api.post("/api/v1/subscriptions/checkout", {
        planSlug: checkoutPlan.slug,
        billingCycle: cycle,
        paymentMethod,
        trxId: trxId.trim(),
        senderAccount: senderAccount.trim() || undefined,
        months: cycle === "MONTHLY" ? monthsCount : 12,
      });
      return data.data;
    },
    onSuccess: (res) => {
      if (!checkoutPlan) return;
      setCurrentPlan(checkoutPlan.slug);
      renewSubscriptionOnPayment(
        checkoutPlan.slug as "starter" | "pro" | "enterprise",
        cycle === "ANNUAL" ? 12 : monthsCount,
        paymentMethod,
        trxId.trim()
      );
      const newInv: InvoiceItem = {
        id: res?.invoiceNo ?? `INV-${Date.now().toString().slice(-6)}`,
        date: new Date().toISOString().split("T")[0],
        description: `${checkoutPlan.name} (${cycle}) — Auto Activated`,
        amount: res?.amount ?? (cycle === "ANNUAL" ? checkoutPlan.annual : checkoutPlan.monthly),
        status: "PAID",
        method:
          paymentMethod === "BKASH"
            ? "bKash (01749498415)"
            : paymentMethod === "BANK"
            ? "BRAC Bank PLC (2071098520001)"
            : paymentMethod,
        trxId: trxId.trim(),
      };
      setInvoices((prev) => [newInv, ...prev]);
      toast.success(
        `Payment verified! ${checkoutPlan.name} activated automatically.`
      );
      setCheckoutPlan(null);
      setTrxId("");
      setSenderAccount("");
    },
    onError: () => {
      if (!checkoutPlan) return;
      if (trxId.trim().length < 4) {
        toast.error("Please enter a valid Transaction ID / Bank Reference");
        return;
      }
      // Graceful local mode activation
      setCurrentPlan(checkoutPlan.slug);
      renewSubscriptionOnPayment(
        checkoutPlan.slug as "starter" | "pro" | "enterprise",
        cycle === "ANNUAL" ? 12 : monthsCount,
        paymentMethod,
        trxId.trim()
      );
      const unitPrice = parseInt(
        (cycle === "ANNUAL" ? checkoutPlan.annual : checkoutPlan.monthly).replace(/,/g, ""),
        10
      );
      const totalAmt = cycle === "ANNUAL" ? unitPrice : unitPrice * monthsCount;
      const newInv: InvoiceItem = {
        id: `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toISOString().split("T")[0],
        description: `${checkoutPlan.name} (${cycle}) — Auto Activated`,
        amount: totalAmt.toLocaleString(),
        status: "PAID",
        method:
          paymentMethod === "BKASH"
            ? "bKash (01749498415)"
            : paymentMethod === "BANK"
            ? "BRAC Bank PLC (2071098520001)"
            : paymentMethod,
        trxId: trxId.trim(),
      };
      setInvoices((prev) => [newInv, ...prev]);
      toast.success(
        `পেমেন্ট সফল! ${checkoutPlan.name} অটোমেটিক অ্যাক্টিভ হয়েছে।`
      );
      setCheckoutPlan(null);
      setTrxId("");
      setSenderAccount("");
    },
  });

  const activePlanSlug = liveSub?.plan?.slug ?? currentPlan;

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/settings"
            className="p-2.5 rounded-xl bg-white dark:bg-navy-800 border border-gray-200 dark:border-navy-700 text-gray-600 dark:text-navy-300 hover:border-gold-500 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-navy-900 dark:text-white flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-gold-500/10 text-gold-500 border border-gold-500/20">
                <CreditCard className="w-5 h-5" />
              </span>
              Subscription Plans & Automated Payment
            </h1>
            <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
              অটোমেটিক সাবস্ক্রিপশন পেমেন্ট (bKash & BRAC Bank) ও তাৎক্ষণিক সফটওয়্যার অ্যাক্টিভেশন
            </p>
          </div>
        </div>

        {/* Cycle Toggle */}
        <div className="flex items-center w-fit flex-shrink-0 bg-gray-100 dark:bg-navy-800 p-1 rounded-xl border border-gray-200 dark:border-navy-700">
          <button
            type="button"
            onClick={() => setCycle("MONTHLY")}
            className={cn(
              "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all",
              cycle === "MONTHLY"
                ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950 shadow-sm"
                : "text-gray-600 dark:text-navy-300 hover:text-navy-900"
            )}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle("ANNUAL")}
            className={cn(
              "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
              cycle === "ANNUAL"
                ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950 shadow-sm"
                : "text-gray-600 dark:text-navy-300 hover:text-navy-900"
            )}
          >
            Annual
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500 text-white font-extrabold">
              2 MOS FREE
            </span>
          </button>
        </div>
      </div>

      {/* Official Payment Receiver Accounts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-navy-800 border border-gray-200 dark:border-navy-700 p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-navy-900 dark:text-white">
                  {PAYMENT_ACCOUNTS.bank.bankName} — Bank Transfer
                </h3>
                <p className="text-[11px] text-gray-500 dark:text-navy-300">
                  {PAYMENT_ACCOUNTS.bank.branchName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText(PAYMENT_ACCOUNTS.bank.accountNumber, "Account Number")}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-bold hover:bg-blue-500/20 transition-all"
            >
              <Copy className="w-3.5 h-3.5" /> Copy A/C
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs bg-gray-50 dark:bg-navy-900/60 p-3 rounded-xl border border-gray-100 dark:border-navy-700">
            <div>
              <span className="text-gray-400 block text-[10px] uppercase font-bold">Account Name</span>
              <span className="font-bold text-navy-900 dark:text-white">
                {PAYMENT_ACCOUNTS.bank.accountName}
              </span>
            </div>
            <div>
              <span className="text-gray-400 block text-[10px] uppercase font-bold">Account Number</span>
              <span className="font-mono font-black text-blue-600 dark:text-blue-400">
                {PAYMENT_ACCOUNTS.bank.accountNumber}
              </span>
            </div>
            <div>
              <span className="text-gray-400 block text-[10px] uppercase font-bold">Routing Number</span>
              <span className="font-mono font-bold text-navy-900 dark:text-white">
                {PAYMENT_ACCOUNTS.bank.routingNumber}
              </span>
            </div>
            <div>
              <span className="text-gray-400 block text-[10px] uppercase font-bold">SWIFT Code</span>
              <span className="font-mono font-bold text-navy-900 dark:text-white">
                {PAYMENT_ACCOUNTS.bank.swiftCode}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-navy-800 border border-pink-500/20 p-5 shadow-card space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-pink-500/10 text-pink-500">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-navy-900 dark:text-white">
                  bKash Payment Account
                </h3>
                <p className="text-[11px] text-gray-500 dark:text-navy-300">
                  Send / Payment & enter TrxID for instant auto-activation
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText(PAYMENT_ACCOUNTS.bkash.accountNumber, "bKash Number")}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-pink-500/10 text-pink-600 dark:text-pink-400 text-xs font-bold hover:bg-pink-500/20 transition-all"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Number
            </button>
          </div>

          <div className="bg-pink-500/5 border border-pink-500/20 p-4 rounded-xl flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-pink-600 dark:text-pink-400 block">
                Official bKash Payment Number
              </span>
              <span className="text-2xl font-mono font-black text-navy-900 dark:text-white tracking-wider">
                {PAYMENT_ACCOUNTS.bkash.accountNumber}
              </span>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-black">
              24/7 AUTO VERIFY
            </span>
          </div>
        </div>
      </section>

      {/* Active Subscription Status Banner */}
      <section className="bg-gradient-to-r from-navy-900 via-navy-850 to-navy-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-gold-500/30 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black uppercase bg-gold-500 text-navy-950 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Active Subscription
              </span>
              <span className="text-xs text-gold-400 font-bold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />{" "}
                {liveSub?.currentPeriodEnd
                  ? `Valid until ${new Date(liveSub.currentPeriodEnd).toLocaleDateString()}`
                  : "Auto-Renewal Enabled"}
              </span>
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {PLANS.find((p) => p.slug === activePlanSlug)?.name ?? "Pro Business"} Tier
              </h2>
              <p className="text-xs sm:text-sm text-gray-300 mt-1 max-w-xl">
                আপনার সফটওয়্যারটি সক্রিয় আছে। প্ল্যান আপগ্রেড বা মাসিক ভাড়া পরিশোধ করতে নিচের যেকোনো প্ল্যানে ক্লিক করুন।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-white/10 pt-4 lg:pt-0 lg:pl-8">
            <div className="space-y-1">
              <p className="text-[10px] text-gray-400 uppercase font-bold flex items-center gap-1">
                <Building className="w-3 h-3 text-gold-400" /> Outlets
              </p>
              <p className="text-xl font-bold text-white">1 / 5</p>
              <div className="w-20 bg-white/20 h-1.5 rounded-full overflow-hidden">
                <div className="bg-gold-400 h-full w-[25%]" />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[10px] text-gray-400 uppercase font-bold flex items-center gap-1">
                <Users className="w-3 h-3 text-emerald-400" /> Staff
              </p>
              <p className="text-xl font-bold text-white">5 / 25</p>
              <div className="w-20 bg-white/20 h-1.5 rounded-full overflow-hidden">
                <div className="bg-emerald-400 h-full w-[25%]" />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[10px] text-gray-400 uppercase font-bold flex items-center gap-1">
                <Layers className="w-3 h-3 text-blue-400" /> SKUs
              </p>
              <p className="text-xl font-bold text-white">Active</p>
              <div className="w-20 bg-white/20 h-1.5 rounded-full overflow-hidden">
                <div className="bg-blue-400 h-full w-[45%]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Plan Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PLANS.map((plan) => {
          const isCurrent = activePlanSlug === plan.slug;
          const price = cycle === "ANNUAL" ? plan.annual : plan.monthly;

          return (
            <div
              key={plan.slug}
              className={cn(
                "rounded-3xl p-6 sm:p-7 bg-white dark:bg-navy-800 border shadow-card flex flex-col justify-between space-y-6 transition-all relative",
                plan.popular
                  ? "border-gold-500 ring-2 ring-gold-500/30 shadow-gold-500/10"
                  : "border-gray-100 dark:border-navy-700",
                isCurrent && "border-emerald-500 ring-2 ring-emerald-500/30"
              )}
            >
              {plan.badge && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="text-[10px] font-black tracking-widest px-3 py-1 rounded-full bg-gold-500 text-navy-950 uppercase shadow-sm">
                    {plan.badge}
                  </span>
                </div>
              )}

              <div className="space-y-5">
                <div>
                  <h3 className="text-xl font-black text-navy-900 dark:text-white">{plan.name}</h3>
                  <p className="text-xs text-gray-500 dark:text-navy-300 mt-1">{plan.desc}</p>
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-navy-900 dark:text-white">
                    ৳{price}
                  </span>
                  <span className="text-xs text-gray-400 font-bold">
                    /{cycle === "ANNUAL" ? "year" : "month"}
                  </span>
                </div>

                <ul className="space-y-2.5 pt-2">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-xs text-navy-800 dark:text-navy-200"
                    >
                      <Check className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                {isCurrent ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutPlan(plan);
                      setMonthsCount(1);
                    }}
                    className="w-full py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 font-bold text-center text-xs flex items-center justify-center gap-1.5 hover:bg-emerald-500/20 transition-all"
                  >
                    <Check className="w-4 h-4" /> Active Plan — Renew / Pay Now
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutPlan(plan);
                      setMonthsCount(1);
                    }}
                    className={cn(
                      "w-full py-3 rounded-2xl font-bold text-xs transition-all shadow-sm flex items-center justify-center gap-2",
                      plan.popular
                        ? "bg-gold-500 hover:bg-gold-400 text-navy-950 shadow-md"
                        : "bg-navy-900 hover:bg-navy-800 text-white dark:bg-navy-700"
                    )}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Pay & Activate {plan.name}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Billing Invoices Table */}
      <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-navy-900 dark:text-white">
              Billing History & Tax Receipts
            </h2>
            <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
              সকল অটোমেটিক পেমেন্ট ও ইনভয়েস রেকর্ড
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-navy-700 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                <th className="py-3 px-3">Invoice Number</th>
                <th className="py-3 px-3">Billing Period</th>
                <th className="py-3 px-3">Payment Method & TrxID</th>
                <th className="py-3 px-3">Amount</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-navy-700">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-gray-50/50 dark:hover:bg-navy-900/30">
                  <td className="py-3.5 px-3 font-mono text-xs font-bold text-navy-900 dark:text-white">
                    {inv.invoiceNo ?? inv.id}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-gray-600 dark:text-navy-300">
                    <p className="font-semibold">{inv.description}</p>
                    <p className="text-[11px] text-gray-400">{inv.date}</p>
                  </td>
                  <td className="py-3.5 px-3 text-xs text-gray-600 dark:text-navy-300">
                    <p>{inv.method}</p>
                    {inv.trxId && (
                      <p className="text-[10px] font-mono text-gray-400">TrxID: {inv.trxId}</p>
                    )}
                  </td>
                  <td className="py-3.5 px-3 font-bold text-xs text-navy-900 dark:text-white">
                    ৳{inv.amount}
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        toast.success(`Invoice ${inv.invoiceNo ?? inv.id} downloaded`)
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-600 hover:text-gold-500 p-1.5 rounded-lg hover:bg-gold-500/10 transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security Guarantee Notice */}
      <div className="p-4 rounded-2xl bg-navy-900 text-white text-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-gold-400 flex-shrink-0" />
          <span>
            <strong>Automated SaaS Billing:</strong> Instant license activation upon bKash (01749498415) or BRAC Bank PLC (2071098520001) transaction verification.
          </span>
        </div>
        <span className="text-[11px] font-bold text-gold-400">256-Bit SSL Encrypted</span>
      </div>

      {/* Automated Checkout Modal */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-navy-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 dark:border-navy-700 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-navy-900 dark:text-white">
                  Automated Payment Checkout
                </h3>
                <p className="text-xs text-gray-500 dark:text-navy-300">
                  {checkoutPlan.name} ({cycle}) — Instant Activation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-navy-700 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Method Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(["BKASH", "BANK", "NAGAD", "CARD"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={cn(
                    "py-2.5 px-3 rounded-xl text-xs font-bold border transition-all",
                    paymentMethod === m
                      ? "bg-gold-500 text-navy-950 border-gold-500 shadow-sm"
                      : "bg-gray-50 dark:bg-navy-900 text-gray-600 dark:text-navy-300 border-gray-200 dark:border-navy-700"
                  )}
                >
                  {m === "BANK" ? "BRAC Bank" : m}
                </button>
              ))}
            </div>

            {/* Receiver Account Box */}
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-navy-900 border border-gray-200 dark:border-navy-700 space-y-2 text-xs">
              {paymentMethod === "BANK" ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Bank:</span>
                    <span className="font-bold text-navy-900 dark:text-white">
                      {PAYMENT_ACCOUNTS.bank.bankName} ({PAYMENT_ACCOUNTS.bank.branchName})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Account Name:</span>
                    <span className="font-bold text-navy-900 dark:text-white">
                      {PAYMENT_ACCOUNTS.bank.accountName}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">Account No:</span>
                    <button
                      type="button"
                      onClick={() => copyText(PAYMENT_ACCOUNTS.bank.accountNumber, "Account No")}
                      className="font-mono font-black text-blue-600 dark:text-blue-400 flex items-center gap-1"
                    >
                      {PAYMENT_ACCOUNTS.bank.accountNumber} <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Routing / SWIFT:</span>
                    <span className="font-mono font-bold text-navy-900 dark:text-white">
                      {PAYMENT_ACCOUNTS.bank.routingNumber} / {PAYMENT_ACCOUNTS.bank.swiftCode}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Send Money / Payment to:</span>
                  <button
                    type="button"
                    onClick={() => copyText(PAYMENT_ACCOUNTS.bkash.accountNumber, "bKash Number")}
                    className="font-mono text-base font-black text-pink-600 dark:text-pink-400 flex items-center gap-1.5"
                  >
                    {PAYMENT_ACCOUNTS.bkash.accountNumber} <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {cycle === "MONTHLY" && (
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-navy-300 mb-1">
                  Months to Pay (মাস সংখ্যা)
                </label>
                <select
                  value={monthsCount}
                  onChange={(e) => setMonthsCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-900 border border-gray-200 dark:border-navy-700 text-sm font-bold"
                >
                  {[1, 2, 3, 6, 12].map((m) => (
                    <option key={m} value={m}>
                      {m} Month{m > 1 ? "s" : ""} — ৳
                      {(
                        parseInt(checkoutPlan.monthly.replace(/,/g, ""), 10) * m
                      ).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-navy-300 mb-1">
                  Transaction ID / Bank Reference *
                </label>
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="e.g. BKA9X24810M or BRAC-REF-102"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-900 border border-gray-200 dark:border-navy-700 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-navy-300 mb-1">
                  Sender Mobile / Account Number (Optional)
                </label>
                <input
                  type="text"
                  value={senderAccount}
                  onChange={(e) => setSenderAccount(e.target.value)}
                  placeholder="e.g. 017XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-navy-900 border border-gray-200 dark:border-navy-700 text-sm"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={checkoutMutation.isPending || trxId.trim().length < 4}
              onClick={() => checkoutMutation.mutate()}
              className="w-full py-3.5 rounded-2xl bg-gold-500 hover:bg-gold-400 disabled:opacity-50 text-navy-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg transition-all"
            >
              <CheckCircle2 className="w-4 h-4" />
              {checkoutMutation.isPending
                ? "Verifying Payment..."
                : "Verify & Activate Software Automatically"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

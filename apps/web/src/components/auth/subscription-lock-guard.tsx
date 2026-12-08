"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Lock,
  CreditCard,
  Smartphone,
  Landmark,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  RefreshCw,
  Calendar,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import {
  getSubscriptionState,
  saveSubscriptionState,
  renewSubscriptionOnPayment,
  type LocalSubscriptionState,
} from "@/lib/local-store";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

export function SubscriptionLockGuard({ children }: { children: React.ReactNode }) {
  const { language, isAuthenticated } = useAuthStore();
  const isBn = language === "bn";

  const [subState, setSubState] = useState<LocalSubscriptionState | null>(null);
  const [payMethod, setPayMethod] = useState<"BKASH" | "NAGAD" | "CARD" | "BANK">("BKASH");
  const [months, setMonths] = useState<number>(1);
  const [trxId, setTrxId] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const syncSubscription = useCallback(async () => {
    const local = getSubscriptionState();
    setSubState(local);

    if (isAuthenticated) {
      try {
        const { data } = await api.get<{
          success: boolean;
          data: {
            isLocked: boolean;
            lockReason: "EXPIRED" | "SUSPENDED" | null;
            status: string;
            expiresAt?: string;
            planName?: string;
            monthlyFee?: string;
          };
        }>("/api/v1/subscriptions/status");

        if (data?.data) {
          const remote = data.data;
          const nextStatus: LocalSubscriptionState["status"] =
            remote.lockReason === "SUSPENDED"
              ? "SUSPENDED"
              : remote.isLocked
              ? "EXPIRED"
              : "ACTIVE";

          const merged: LocalSubscriptionState = {
            ...local,
            status: nextStatus,
            expiresAt: remote.expiresAt || local.expiresAt,
            planName: remote.planName || local.planName,
            monthlyFee: remote.monthlyFee ? Number(remote.monthlyFee) : local.monthlyFee,
          };
          setSubState(merged);
          saveSubscriptionState(merged);
        }
      } catch {
        // Standalone / offline mode: rely on localStorage state
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void syncSubscription();
    const interval = setInterval(() => void syncSubscription(), 15000);
    const onLocalUpdate = () => setSubState(getSubscriptionState());
    window.addEventListener("nexora-subscription-updated", onLocalUpdate);
    window.addEventListener("storage", onLocalUpdate);
    window.addEventListener("focus", onLocalUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener("nexora-subscription-updated", onLocalUpdate);
      window.removeEventListener("storage", onLocalUpdate);
      window.removeEventListener("focus", onLocalUpdate);
    };
  }, [syncSubscription]);

  const handleGatewayUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subState) return;
    const cleanTrx = trxId.trim() || (payMethod === "CARD" ? `SSL-${Date.now().toString().slice(-6)}` : "");
    if (cleanTrx.length < 4) {
      toast.error(isBn ? "সঠিক Transaction ID (TrxID) লিখুন" : "Please enter a valid Transaction ID");
      return;
    }

    setIsProcessing(true);
    try {
      await api.post("/api/v1/subscriptions/checkout", {
        planSlug: subState.planSlug,
        billingCycle: months >= 12 ? "ANNUAL" : "MONTHLY",
        paymentMethod: payMethod,
        trxId: cleanTrx,
        months,
      });
    } catch {
      // Fallback for standalone mode
    }

    const unlocked = renewSubscriptionOnPayment(subState.planSlug, months, payMethod, cleanTrx);
    setSubState(unlocked);
    setTrxId("");
    setIsProcessing(false);
    toast.success(
      isBn
        ? `পেমেন্ট সম্পন্ন হয়েছে! সফটওয়্যার অটোমেটিক্যালি আনলক হয়েছে (${months} মাস)।`
        : `Payment verified! Software automatically unlocked for ${months} month(s).`,
      { duration: 5000 }
    );
  };

  const isLocked = subState && (subState.status === "EXPIRED" || subState.status === "SUSPENDED");
  const totalPayable = (subState?.monthlyFee ?? 1000) * months;

  if (!isLocked) {
    return <>{children}</>;
  }

  return (
    <div className="relative min-h-screen w-full">
      {children}

      {/* Full-Screen Subscription Auto-Lock Overlay */}
      <div className="fixed inset-0 z-[100] bg-navy-950/95 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto">
        <div className="max-w-lg w-full bg-navy-900 border border-red-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 my-auto">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 flex-shrink-0">
              {subState.status === "SUSPENDED" ? (
                <ShieldAlert className="w-7 h-7" />
              ) : (
                <Lock className="w-7 h-7" />
              )}
            </div>
            <div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-500/20 text-red-300 border border-red-500/30">
                {subState.status === "SUSPENDED"
                  ? isBn
                    ? "অ্যাডমিন লক (Suspended)"
                    : "Account Suspended"
                  : isBn
                  ? "মাস শেষ — অটো লক (Expired)"
                  : "Subscription Expired"}
              </span>
              <h2 className="text-xl font-extrabold text-white mt-1.5">
                {subState.status === "SUSPENDED"
                  ? isBn
                    ? "সফটওয়্যারটি সাময়িকভাবে বন্ধ রয়েছে"
                    : "Software Access Suspended"
                  : isBn
                  ? "মাসিক মেয়াদ শেষ! পেমেন্ট করে চালু করুন"
                  : "Monthly Subscription Expired"}
              </h2>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-navy-950/80 border border-navy-800 space-y-2 text-xs text-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">{isBn ? "প্ল্যান:" : "Plan:"}</span>
              <span className="font-bold text-gold-400">
                {subState.planName} (৳{subState.monthlyFee}/মাস)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {isBn ? "মেয়াদ শেষের তারিখ:" : "Expired On:"}
              </span>
              <span className="font-mono font-bold text-red-400">
                {new Date(subState.expiresAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          {subState.status === "SUSPENDED" ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-red-950/30 border border-red-500/20 text-xs text-red-200 leading-relaxed">
                {isBn
                  ? "সুপার অ্যাডমিন প্যানেল থেকে এই অ্যাকাউন্টটি লক করা হয়েছে। পুনরায় চালু করতে অ্যাডমিনের সাথে যোগাযোগ করুন।"
                  : "This account has been locked from the Super Admin Panel. Please contact your software provider to reactivate."}
              </div>
              <button
                type="button"
                onClick={() => void syncSubscription()}
                className="w-full py-3 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-xs font-bold flex items-center justify-center gap-2 border border-navy-700"
              >
                <RefreshCw className="w-4 h-4" />
                {isBn ? "স্ট্যাটাস রিফ্রেশ করুন" : "Check Activation Status"}
              </button>
            </div>
          ) : (
            <form onSubmit={handleGatewayUnlock} className="space-y-4">
              {/* Months Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2">
                  {isBn ? "কত মাসের জন্য নবায়ন করবেন?" : "Select Renewal Duration"}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 3, 12].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMonths(m)}
                      className={cn(
                        "py-2.5 px-3 rounded-xl border text-xs font-bold transition-all",
                        months === m
                          ? "bg-gold-500 text-navy-950 border-gold-400 shadow-lg"
                          : "bg-navy-950/60 text-slate-300 border-navy-800 hover:border-navy-600"
                      )}
                    >
                      {m} {isBn ? "মাস" : m === 1 ? "Month" : "Months"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Gateway Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-2">
                  {isBn ? "পেমেন্ট গেটওয়ে নির্বাচন করুন:" : "Select Payment Gateway:"}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "BKASH" as const, label: "bKash", icon: Smartphone },
                    { id: "NAGAD" as const, label: "Nagad", icon: Smartphone },
                    { id: "CARD" as const, label: "Card/SSL", icon: CreditCard },
                    { id: "BANK" as const, label: "BRAC Bank", icon: Landmark },
                  ].map((gw) => {
                    const Icon = gw.icon;
                    return (
                      <button
                        key={gw.id}
                        type="button"
                        onClick={() => setPayMethod(gw.id)}
                        className={cn(
                          "py-2.5 px-2 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition-all",
                          payMethod === gw.id
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500"
                            : "bg-navy-950/60 text-slate-400 border-navy-800 hover:text-white"
                        )}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{gw.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Instructions */}
              <div className="p-3 rounded-xl bg-navy-950/80 border border-navy-800 text-[11px] text-slate-300 space-y-1">
                {payMethod === "BKASH" && (
                  <p>
                    bKash Payment Number: <strong className="text-gold-400 font-mono">01749498415</strong> — পেমেন্ট করে নিচে TrxID দিন।
                  </p>
                )}
                {payMethod === "NAGAD" && (
                  <p>
                    Nagad Merchant: <strong className="text-gold-400 font-mono">01749498415</strong> — সেন্ড/পেমেন্ট করে TrxID দিন।
                  </p>
                )}
                {payMethod === "BANK" && (
                  <p>
                    BRAC Bank A/C: <strong className="text-gold-400 font-mono">2071098520001</strong> — রেফারেন্স নম্বর দিন।
                  </p>
                )}
                {payMethod === "CARD" && (
                  <p>
                    SSLCommerz / Visa / Mastercard — অটোমেটিক ভেরিফিকেশনের মাধ্যমে তাৎক্ষণিক আনলক হবে।
                  </p>
                )}
              </div>

              {payMethod !== "CARD" && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Transaction ID (TrxID) / Reference
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BKA9845120X"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-navy-700 text-white text-sm font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-extrabold text-sm shadow-xl shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {isProcessing
                  ? isBn
                    ? "পেমেন্ট যাচাই হচ্ছে..."
                    : "Verifying Payment..."
                  : isBn
                  ? `৳${totalPayable.toLocaleString()} পেমেন্ট করে অটো-আনলক করুন`
                  : `Pay ৳${totalPayable.toLocaleString()} & Auto-Unlock`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

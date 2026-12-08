"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, ArrowLeft, CheckCircle2, ShieldAlert } from "lucide-react";
import toast from "react-hot-toast";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      toast.error("Please enter your User ID or Email");
      return;
    }
    setSubmitted(true);
    toast.success("Password reset request logged for platform admin");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-950 p-4">
      <div className="w-full max-w-md bg-white dark:bg-navy-800 rounded-2xl border border-gray-200 dark:border-navy-700 shadow-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gold-500/15 text-gold-500 flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-navy-900 dark:text-white">
              Reset Password
            </h1>
            <p className="text-xs text-gray-500 dark:text-navy-300">
              NEXORA POS Client Account Recovery
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
              <CheckCircle2 className="w-4 h-4" />
              <span>Request Submitted</span>
            </div>
            <p className="text-xs text-gray-600 dark:text-navy-200 leading-relaxed">
              Your reset request for <span className="font-mono font-bold">{identifier}</span> has been noted.
              Please contact your NEXORA Platform Administrator to receive a new password from the{" "}
              <span className="font-semibold">Super Admin → Access → Reset Password</span> panel.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                Client passwords are managed securely by your NEXORA Platform Administrator. Submit your User ID or Email below and contact your admin for a new password.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-navy-700 dark:text-navy-200 mb-1.5">
                User ID or Email
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. owner@mybusiness.com"
                className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-navy-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-sm transition-all"
            >
              Request Password Reset
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-gray-100 dark:border-navy-700 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-500 hover:text-gold-400 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { RegisterTenantSchema } from "@nexora/validators";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const INDUSTRIES = [
  { value: "CAFE", label: "Coffee Shop & Café" },
  { value: "RESTAURANT", label: "Restaurant & Dining" },
  { value: "SUPERMARKET", label: "Supermarket & Grocery" },
  { value: "RETAIL", label: "Retail Store" },
  { value: "BAKERY", label: "Bakery & Pastry" },
  { value: "HOTEL", label: "Hotel & Hospitality" },
  { value: "GENERAL", label: "General Business" },
] as const;

export function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    businessName: "",
    ownerName: "",
    email: "",
    phone: "",
    password: "",
    industryMode: "CAFE" as (typeof INDUSTRIES)[number]["value"],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: async (payload: typeof form) => {
      const cleanPayload = {
        ...payload,
        phone: payload.phone.trim() ? payload.phone.trim() : undefined,
      };
      const { data } = await api.post("/api/v1/auth/register", cleanPayload);
      return data;
    },
    onSuccess: () => {
      toast.success("Business account created! Please sign in.");
      router.push("/login");
    },
    onError: (err: { response?: { data?: { error?: { message?: string } } } }) => {
      toast.error(err.response?.data?.error?.message ?? "Registration failed. Please check your details.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const cleanForm = {
      ...form,
      phone: form.phone.trim() ? form.phone.trim() : undefined,
    };
    const result = RegisterTenantSchema.safeParse(cleanForm);
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        const key = err.path[0] as string;
        if (!errs[key]) errs[key] = err.message;
      });
      setErrors(errs);
      return;
    }
    mutation.mutate(form);
  };

  const inputClass = (hasError: boolean) =>
    cn(
      "w-full px-4 py-2.5 rounded-lg border bg-white dark:bg-navy-900 text-navy-900 dark:text-white text-sm",
      "focus:outline-none focus:ring-2 focus:ring-gold-500 transition-all",
      hasError ? "border-red-400 dark:border-red-500" : "border-gray-200 dark:border-navy-600"
    );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
          Business Name
        </label>
        <input
          type="text"
          value={form.businessName}
          onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
          className={inputClass(!!errors.businessName)}
          placeholder="e.g. Dhaka Roast Café"
        />
        {errors.businessName && <p className="mt-1 text-xs text-red-500">{errors.businessName}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
          Industry Mode
        </label>
        <select
          value={form.industryMode}
          onChange={(e) =>
            setForm((f) => ({ ...f, industryMode: e.target.value as typeof form.industryMode }))
          }
          className={inputClass(!!errors.industryMode)}
        >
          {INDUSTRIES.map((ind) => (
            <option key={ind.value} value={ind.value}>
              {ind.label}
            </option>
          ))}
        </select>
        {errors.industryMode && <p className="mt-1 text-xs text-red-500">{errors.industryMode}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
            Owner Name
          </label>
          <input
            type="text"
            value={form.ownerName}
            onChange={(e) => setForm((f) => ({ ...f, ownerName: e.target.value }))}
            className={inputClass(!!errors.ownerName)}
            placeholder="Full name"
          />
          {errors.ownerName && <p className="mt-1 text-xs text-red-500">{errors.ownerName}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
            Phone (Optional)
          </label>
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            className={inputClass(!!errors.phone)}
            placeholder="+8801700000000"
          />
          {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone}</p>}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
          Email Address
        </label>
        <input
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          className={inputClass(!!errors.email)}
          placeholder="owner@mybusiness.com"
        />
        {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
          Password
        </label>
        <input
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          className={inputClass(!!errors.password)}
          placeholder="Min 8 chars, upper, lower, number & symbol"
        />
        {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}
      </div>

      <button
        type="submit"
        disabled={mutation.isPending}
        className={cn(
          "w-full py-3 px-6 rounded-lg font-semibold text-sm transition-all duration-200",
          "bg-gold-500 hover:bg-gold-400 text-navy-900",
          "disabled:opacity-60 disabled:cursor-not-allowed",
          "focus:outline-none focus:ring-2 focus:ring-gold-500 focus:ring-offset-2"
        )}
      >
        {mutation.isPending ? "Creating account..." : "Create Business Account"}
      </button>

      <p className="text-center text-sm text-gray-500 dark:text-navy-400 pt-2">
        Already have an account?{" "}
        <a href="/login" className="text-gold-500 hover:text-gold-400 font-medium transition-colors">
          Sign in
        </a>
      </p>
    </form>
  );
}

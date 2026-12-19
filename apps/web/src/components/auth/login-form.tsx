"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { LoginSchema } from "@nexora/validators";
import type { UserProfile } from "@nexora/shared";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import {
  STORAGE_KEYS,
  saveBusinessProfile,
  getSubscriptionState,
  saveSubscriptionState,
  getSuperAdmins,
  logStaffActivity,
} from "@/lib/local-store";

interface LoginResponse {
  success: boolean;
  data: { accessToken: string; user: UserProfile };
}

export function LoginForm() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const { data: res } = await api.post<LoginResponse>("/api/v1/auth/login", data);
      return res;
    },
    onSuccess: (data) => {
      setAuth(data.data.user, data.data.accessToken);
      toast.success(`Welcome back, ${data.data.user.name}!`);
      router.push("/dashboard");
    },
    onError: () => {
      toast.error("Invalid email or password");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const identifier = form.email.trim().toLowerCase();
    const pwd = form.password.trim();

    if (!identifier) {
      setErrors({ email: "User ID or email is required" });
      return;
    }
    if (!pwd) {
      setErrors({ password: "Password is required" });
      return;
    }

    // Super Admin login (supports all Super Admin Gmails/passwords managed in /admin)
    const superAdmins = getSuperAdmins();
    const matchedAdmin = superAdmins.find(
      (sa) => sa.email.trim().toLowerCase() === identifier && sa.password.trim() === pwd
    );
    if (matchedAdmin) {
      const superUser: UserProfile = {
        id: matchedAdmin.id,
        email: matchedAdmin.email,
        name: matchedAdmin.name || "NEXORA Super Admin",
        isSuperAdmin: true,
        permissions: ["*:*"],
        roles: ["SUPER_ADMIN"],
      };
      setAuth(superUser, `nexora-super-admin-${Date.now()}`);
      try {
        localStorage.removeItem("nexora_enabled_modules");
      } catch {}
      toast.success(`Welcome, ${matchedAdmin.name}!`);
      router.push("/admin");
      return;
    }

    // Check Super-Admin provisioned client accounts in localStorage first
    try {
      const rawTenants = localStorage.getItem(STORAGE_KEYS.ADMIN_TENANTS);
      if (rawTenants) {
        const tenants = JSON.parse(rawTenants) as Array<{
          id: string;
          name: string;
          slug: string;
          ownerName: string;
          ownerPhone?: string;
          ownerEmail: string;
          loginUserId?: string;
          loginPassword?: string;
          industryMode?: string;
          planName?: string;
          monthlyFee?: number;
          status: string;
          nextBillingDate?: string;
          lastPaidDate?: string;
          modules?: { pos?: boolean; kds?: boolean; inventory?: boolean; accounting?: boolean; aiAdvisor?: boolean };
        }>;
        const matched = tenants.find(
          (t) =>
            (t.loginUserId?.trim().toLowerCase() === identifier ||
              t.ownerEmail?.trim().toLowerCase() === identifier ||
              t.slug?.trim().toLowerCase() === identifier) &&
            t.loginPassword?.trim() === pwd
        );
        if (matched) {
          if (matched.status === "SUSPENDED") {
            toast.error("Account suspended. Please contact platform administrator.");
            return;
          }
          const clientUser: UserProfile = {
            id: `owner-${matched.id}`,
            email: matched.loginUserId || matched.ownerEmail,
            name: matched.ownerName || matched.name,
            isSuperAdmin: false,
            permissions: ["*:*"],
            roles: ["OWNER"],
            tenant: {
              id: matched.id,
              name: matched.name,
              slug: matched.slug,
              industryMode: (matched.industryMode as any) || "RESTAURANT",
              currency: "BDT",
              currencySymbol: "৳",
              language: "en",
              timezone: "Asia/Dhaka",
            },
          };
          setAuth(clientUser, `nexora-client-${matched.id}-${Date.now()}`);
          try {
            if (matched.modules) {
              localStorage.setItem("nexora_enabled_modules", JSON.stringify(matched.modules));
            } else {
              localStorage.removeItem("nexora_enabled_modules");
            }
          } catch {}
          saveBusinessProfile({
            name: matched.name,
            phone: matched.ownerPhone || "",
            address: "",
            industryMode: matched.industryMode || "RESTAURANT",
          });
          const currentSub = getSubscriptionState();
          saveSubscriptionState({
            ...currentSub,
            planName: matched.planName || currentSub.planName,
            monthlyFee: matched.monthlyFee ?? currentSub.monthlyFee,
            status: "ACTIVE",
            expiresAt: matched.nextBillingDate
              ? new Date(matched.nextBillingDate).toISOString()
              : currentSub.expiresAt,
            lastPaymentDate:
              matched.lastPaidDate && matched.lastPaidDate !== "—"
                ? new Date(matched.lastPaidDate).toISOString()
                : currentSub.lastPaymentDate,
          });
          toast.success(`Welcome, ${matched.ownerName || matched.name}!`);
          router.push("/dashboard");
          return;
        }
      }

      // Check Team / Staff accounts created in /settings/team
      const rawStaff = localStorage.getItem(STORAGE_KEYS.TEAM_USERS);
      if (rawStaff) {
        const staffList = JSON.parse(rawStaff) as Array<{
          id: string;
          name: string;
          email: string;
          phone?: string;
          status: string;
          roleName: string;
          password?: string;
        }>;
        const matchedStaff = staffList.find(
          (u) => u.email?.trim().toLowerCase() === identifier && u.password?.trim() === pwd
        );
        if (matchedStaff) {
          if (matchedStaff.status === "SUSPENDED") {
            toast.error("Staff account suspended. Contact your store owner.");
            return;
          }
          const staffUser: UserProfile = {
            id: matchedStaff.id,
            email: matchedStaff.email,
            name: matchedStaff.name,
            isSuperAdmin: false,
            permissions: ["*:*"],
            roles: [matchedStaff.roleName],
          };
          setAuth(staffUser, `nexora-staff-${matchedStaff.id}-${Date.now()}`);
          logStaffActivity({
            actorName: matchedStaff.name,
            actorEmail: matchedStaff.email,
            actorRole: matchedStaff.roleName,
            action: "LOGIN",
            details: `Signed in as ${matchedStaff.roleName}`,
          });
          toast.success(`Welcome, ${matchedStaff.name} (${matchedStaff.roleName})!`);
          router.push("/dashboard");
          return;
        }
      }
    } catch {
      // Fall through to backend API login
    }

    const result = LoginSchema.safeParse(form);
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        const key = err.path[0] as string;
        errs[key] = err.message;
      });
      setErrors(errs);
      return;
    }
    mutation.mutate(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
          User ID or Email
        </label>
        <input
          type="text"
          autoComplete="username"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          className={cn(
            "w-full px-4 py-3 rounded-lg border bg-white dark:bg-navy-900 text-navy-900 dark:text-white",
            "focus:outline-none focus:ring-2 focus:ring-gold-500 transition-all",
            errors.email
              ? "border-red-400 dark:border-red-500"
              : "border-gray-200 dark:border-navy-600"
          )}
          placeholder="owner@mybusiness.com or client-slug"
        />
        {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-navy-700 dark:text-navy-300 mb-1">
          Password
        </label>
        <input
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          className={cn(
            "w-full px-4 py-3 rounded-lg border bg-white dark:bg-navy-900 text-navy-900 dark:text-white",
            "focus:outline-none focus:ring-2 focus:ring-gold-500 transition-all",
            errors.password
              ? "border-red-400 dark:border-red-500"
              : "border-gray-200 dark:border-navy-600"
          )}
          placeholder="••••••••"
        />
        {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}
      </div>

      <div className="flex items-center justify-end">
        <a href="/forgot-password" className="text-xs text-gold-500 hover:text-gold-400 transition-colors">
          Forgot password?
        </a>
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
        {mutation.isPending ? "Signing in..." : "Sign in"}
      </button>

      <p className="text-center text-sm text-gray-500 dark:text-navy-400 pt-2">
        New business?{" "}
        <a href="/register" className="text-gold-500 hover:text-gold-400 font-medium transition-colors">
          Start free trial
        </a>
      </p>
    </form>
  );
}

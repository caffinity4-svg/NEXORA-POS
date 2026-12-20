"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Shield,
  Building2,
  CheckCircle2,
  Ban,
  ArrowLeft,
  Plus,
  Search,
  LogIn,
  DollarSign,
  Activity,
  Layers,
  Sparkles,
  Edit2,
  Trash2,
  CreditCard,
  Calendar,
  AlertTriangle,
  Phone,
  Receipt,
  Check,
  X,
  Sliders,
  Lock,
  Unlock,
  RotateCcw,
  Landmark,
  Smartphone,
  Copy,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  STORAGE_KEYS,
  isAppFactoryReset,
  performFullFactoryReset,
  getSubscriptionState,
  saveSubscriptionState,
  saveCollection,
  saveBusinessProfile,
  getSuperAdmins,
  saveSuperAdmins,
  type SuperAdminAccount,
  getStaffActivityLogs,
  clearStaffActivityLogs,
  exportStoreSnapshot,
  importStoreSnapshot,
  type StaffActivityLog,
} from "@/lib/local-store";
import { api } from "@/lib/api";
import { cn, formatMoney } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

type BusinessMode =
  | "RESTAURANT"
  | "CAFE"
  | "BAKERY"
  | "SUPERMARKET"
  | "RETAIL"
  | "HOTEL";

type TenantStatus = "ACTIVE" | "TRIAL" | "SUSPENDED";
type RentStatus = "PAID" | "DUE" | "OVERDUE";

interface SubscriptionPlan {
  id: string;
  name: string;
  monthlyFee: number;
  maxBranches: number;
  maxUsers: number;
  features: string[];
  badgeColor: string;
}

interface PlatformTenant {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  industryMode: BusinessMode;
  planId: string;
  planName: string;
  monthlyFee: number;
  status: TenantStatus;
  rentStatus: RentStatus;
  nextBillingDate: string;
  lastPaidDate: string;
  branches: number;
  users: number;
  joinedDate: string;
  loginUserId?: string;
  loginPassword?: string;
  modules: {
    pos: boolean;
    kds: boolean;
    inventory: boolean;
    accounting: boolean;
    aiAdvisor: boolean;
    tables?: boolean;
    orders?: boolean;
    products?: boolean;
    customers?: boolean;
    employees?: boolean;
    reports?: boolean;
    settings?: boolean;
  };
}

interface RentPaymentRecord {
  id: string;
  tenantId: string;
  tenantName: string;
  amount: number;
  monthsCovered: number;
  method: "BKASH" | "NAGAD" | "CASH" | "BANK" | "ROCKET";
  trxId: string;
  paidAt: string;
  note?: string;
}

const INITIAL_PLANS: SubscriptionPlan[] = [
  {
    id: "plan-starter",
    name: "Starter",
    monthlyFee: 500,
    maxBranches: 1,
    maxUsers: 3,
    features: ["POS Billing", "Thermal Receipt", "Basic Inventory", "Daily Sales Report"],
    badgeColor: "blue",
  },
  {
    id: "plan-standard",
    name: "Standard",
    monthlyFee: 600,
    maxBranches: 2,
    maxUsers: 6,
    features: ["POS + Table Management", "KDS Kitchen Display", "Stock & Suppliers", "Customer CRM"],
    badgeColor: "emerald",
  },
  {
    id: "plan-pro",
    name: "Pro Business",
    monthlyFee: 1000,
    maxBranches: 5,
    maxUsers: 15,
    features: ["Full Restaurant/Cafe/Bakery", "KDS + BDS", "Accounting & P&L", "AI Business Advisor"],
    badgeColor: "gold",
  },
  {
    id: "plan-enterprise",
    name: "Enterprise",
    monthlyFee: 2500,
    maxBranches: 20,
    maxUsers: 100,
    features: ["Unlimited Outlets", "Multi-Branch Sync", "Dedicated Support", "Custom Branding"],
    badgeColor: "purple",
  },
];

const INITIAL_TENANTS: PlatformTenant[] = [
  {
    id: "t-1",
    name: "Dhaka Spice & Biryani House",
    slug: "dhaka-spice",
    ownerName: "Kamrul Hasan",
    ownerPhone: "+880 1711-223344",
    ownerEmail: "kamrul@dhakaspice.com",
    industryMode: "RESTAURANT",
    planId: "plan-pro",
    planName: "Pro Business",
    monthlyFee: 1000,
    status: "ACTIVE",
    rentStatus: "PAID",
    nextBillingDate: "2026-12-26",
    lastPaidDate: "2026-11-26",
    branches: 2,
    users: 10,
    joinedDate: "2026-01-15",
    modules: { pos: true, kds: true, inventory: true, accounting: true, aiAdvisor: true },
  },
  {
    id: "t-2",
    name: "Bean & Aroma Coffee Lounge",
    slug: "bean-aroma",
    ownerName: "Nusrat Jahan",
    ownerPhone: "+880 1812-556677",
    ownerEmail: "nusrat@beanaroma.bd",
    industryMode: "CAFE",
    planId: "plan-standard",
    planName: "Standard",
    monthlyFee: 600,
    status: "ACTIVE",
    rentStatus: "DUE",
    nextBillingDate: "2026-11-28",
    lastPaidDate: "2026-10-28",
    branches: 1,
    users: 5,
    joinedDate: "2026-03-10",
    modules: { pos: true, kds: true, inventory: true, accounting: false, aiAdvisor: true },
  },
  {
    id: "t-3",
    name: "Golden Crust Bakery & Pastry",
    slug: "golden-crust",
    ownerName: "Tanvir Ahmed",
    ownerPhone: "+880 1913-889900",
    ownerEmail: "tanvir@goldencrust.com",
    industryMode: "BAKERY",
    planId: "plan-starter",
    planName: "Starter",
    monthlyFee: 500,
    status: "ACTIVE",
    rentStatus: "PAID",
    nextBillingDate: "2026-12-20",
    lastPaidDate: "2026-11-20",
    branches: 1,
    users: 3,
    joinedDate: "2026-05-01",
    modules: { pos: true, kds: false, inventory: true, accounting: false, aiAdvisor: false },
  },
  {
    id: "t-4",
    name: "Uttara Fresh Super Shop",
    slug: "uttara-fresh",
    ownerName: "Rafiqul Islam",
    ownerPhone: "+880 1614-112233",
    ownerEmail: "rafiq@uttarafresh.com",
    industryMode: "SUPERMARKET",
    planId: "plan-pro",
    planName: "Pro Business",
    monthlyFee: 1000,
    status: "TRIAL",
    rentStatus: "DUE",
    nextBillingDate: "2026-12-01",
    lastPaidDate: "—",
    branches: 2,
    users: 8,
    joinedDate: "2026-11-15",
    modules: { pos: true, kds: false, inventory: true, accounting: true, aiAdvisor: true },
  },
  {
    id: "t-5",
    name: "Mirpur Kebab & Grill",
    slug: "mirpur-kebab",
    ownerName: "Sajid Hossain",
    ownerPhone: "+880 1515-445566",
    ownerEmail: "sajid@mirpurkebab.com",
    industryMode: "RESTAURANT",
    planId: "plan-starter",
    planName: "Starter",
    monthlyFee: 500,
    status: "SUSPENDED",
    rentStatus: "OVERDUE",
    nextBillingDate: "2026-11-10",
    lastPaidDate: "2026-10-10",
    branches: 1,
    users: 3,
    joinedDate: "2026-07-10",
    modules: { pos: true, kds: true, inventory: true, accounting: false, aiAdvisor: false },
  },
];

const INITIAL_PAYMENTS: RentPaymentRecord[] = [
  {
    id: "pay-1",
    tenantId: "t-1",
    tenantName: "Dhaka Spice & Biryani House",
    amount: 1000,
    monthsCovered: 1,
    method: "BKASH",
    trxId: "BKA9845120X",
    paidAt: "2026-11-26 10:15 AM",
    note: "November monthly rent",
  },
  {
    id: "pay-2",
    tenantId: "t-3",
    tenantName: "Golden Crust Bakery & Pastry",
    amount: 500,
    monthsCovered: 1,
    method: "NAGAD",
    trxId: "NGD7731209P",
    paidAt: "2026-11-20 04:40 PM",
    note: "Starter monthly fee",
  },
  {
    id: "pay-3",
    tenantId: "t-2",
    tenantName: "Bean & Aroma Coffee Lounge",
    amount: 600,
    monthsCovered: 1,
    method: "CASH",
    trxId: "CASH-1042",
    paidAt: "2026-10-28 02:10 PM",
    note: "October rent collected",
  },
];

type ActiveTab = "tenants" | "payments" | "plans" | "admins" | "activity";

export default function SuperAdminPage() {
  const { language, setLanguage, user, isAuthenticated } = useAuthStore();
  const isBn = language === "bn";
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    setAuthChecked(true);
    setSuperAdmins(getSuperAdmins());
  }, []);

  // Super Admin Account Management State
  const [superAdmins, setSuperAdmins] = useState<SuperAdminAccount[]>([]);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<SuperAdminAccount | null>(null);
  const [visibleAdminPassIds, setVisibleAdminPassIds] = useState<Record<string, boolean>>({});
  const [adminForm, setAdminForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "Super Admin",
  });

  const openCreateAdmin = () => {
    setEditingAdmin(null);
    setAdminForm({ name: "", email: "", password: "", role: "Co-Super Admin" });
    setAdminModalOpen(true);
  };

  const openEditAdmin = (sa: SuperAdminAccount) => {
    setEditingAdmin(sa);
    setAdminForm({
      name: sa.name,
      email: sa.email,
      password: sa.password,
      role: sa.role,
    });
    setAdminModalOpen(true);
  };

  const handleSaveAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    const email = adminForm.email.trim().toLowerCase();
    const password = adminForm.password.trim();
    if (!email || !password) {
      toast.error(isBn ? "জিমেইল ও পাসওয়ার্ড দিন" : "Email and password are required");
      return;
    }
    if (password.length < 6) {
      toast.error(isBn ? "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে" : "Password must be at least 6 characters");
      return;
    }
    if (editingAdmin) {
      const next = superAdmins.map((sa) =>
        sa.id === editingAdmin.id
          ? {
              ...sa,
              name: adminForm.name.trim() || sa.name,
              email,
              password,
              role: adminForm.role.trim() || sa.role,
            }
          : sa
      );
      setSuperAdmins(next);
      saveSuperAdmins(next);
      toast.success(isBn ? "সুপার অ্যাডমিন আপডেট হয়েছে!" : "Super Admin updated!");
    } else {
      if (superAdmins.some((sa) => sa.email.toLowerCase() === email)) {
        toast.error(isBn ? "এই ইমেইলটি ইতোমধ্যে আছে" : "This email already exists");
        return;
      }
      const created: SuperAdminAccount = {
        id: `sa-${Date.now()}`,
        name: adminForm.name.trim() || "Super Admin",
        email,
        password,
        role: adminForm.role.trim() || "Co-Super Admin",
        createdAt: new Date().toISOString().split("T")[0],
      };
      const next = [...superAdmins, created];
      setSuperAdmins(next);
      saveSuperAdmins(next);
      toast.success(isBn ? "নতুন সুপার অ্যাডমিন যুক্ত হয়েছে!" : "New Super Admin added!");
    }
    setAdminModalOpen(false);
  };

  const handleDeleteAdmin = (sa: SuperAdminAccount) => {
    if (superAdmins.length <= 1) {
      toast.error(
        isBn
          ? "অন্তত ১টি সুপার অ্যাডমিন অ্যাকাউন্ট থাকতে হবে!"
          : "At least 1 Super Admin account must remain!"
      );
      return;
    }
    const next = superAdmins.filter((x) => x.id !== sa.id);
    setSuperAdmins(next);
    saveSuperAdmins(next);
    toast.success(isBn ? `"${sa.email}" ডিলিট করা হয়েছে` : `Deleted "${sa.email}"`);
  };

  const [activeTab, setActiveTab] = useState<ActiveTab>("tenants");
  const [tenants, setTenants] = useState<PlatformTenant[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(INITIAL_PLANS);
  const [payments, setPayments] = useState<RentPaymentRecord[]>([]);

  const syncAdminToServer = (nextTenants: PlatformTenant[], nextAdmins?: SuperAdminAccount[]) => {
    try {
      void fetch("/api/sync-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenants: nextTenants,
          replaceTenants: true,
          storeData: exportStoreSnapshot(),
          ...(nextAdmins ? { superAdmins: nextAdmins, replaceSuperAdmins: true } : {}),
        }),
      }).catch(() => {});
    } catch {}
  };

  const updateTenants = (updater: (prev: PlatformTenant[]) => PlatformTenant[]) => {
    setTenants((prev) => {
      const next = updater(prev);
      saveCollection(STORAGE_KEYS.ADMIN_TENANTS, next);
      syncAdminToServer(next);
      return next;
    });
  };

  const updatePlans = (updater: (prev: SubscriptionPlan[]) => SubscriptionPlan[]) => {
    setPlans((prev) => {
      const next = updater(prev);
      saveCollection(STORAGE_KEYS.ADMIN_PLANS, next);
      return next;
    });
  };

  const updatePayments = (updater: (prev: RentPaymentRecord[]) => RentPaymentRecord[]) => {
    setPayments((prev) => {
      const next = updater(prev);
      saveCollection(STORAGE_KEYS.ADMIN_PAYMENTS, next);
      return next;
    });
  };

  useEffect(() => {
    try {
      const rawT = localStorage.getItem(STORAGE_KEYS.ADMIN_TENANTS);
      const loadedTenants = rawT !== null ? JSON.parse(rawT) : INITIAL_TENANTS;
      setTenants(loadedTenants);
      syncAdminToServer(loadedTenants, getSuperAdmins());
    } catch {
      setTenants(INITIAL_TENANTS);
      syncAdminToServer(INITIAL_TENANTS, getSuperAdmins());
    }
    try {
      const rawP = localStorage.getItem(STORAGE_KEYS.ADMIN_PLANS);
      if (rawP !== null) setPlans(JSON.parse(rawP));
    } catch {}
    try {
      const rawPay = localStorage.getItem(STORAGE_KEYS.ADMIN_PAYMENTS);
      setPayments(rawPay !== null ? JSON.parse(rawPay) : isAppFactoryReset() ? [] : INITIAL_PAYMENTS);
    } catch {
      setPayments(isAppFactoryReset() ? [] : INITIAL_PAYMENTS);
    }
    setActivityLogs(getStaffActivityLogs());
    const handleActivity = () => setActivityLogs(getStaffActivityLogs());
    const fetchLiveSessions = async () => {
      try {
        const res = await fetch("/api/sync-access", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (Array.isArray(json?.data?.activeSessions)) {
          setActiveSessions(json.data.activeSessions);
        }
        if (json?.data?.storeData) {
          importStoreSnapshot(json.data.storeData);
          setActivityLogs(getStaffActivityLogs());
        }
      } catch {}
    };
    void fetchLiveSessions();
    const liveTimer = setInterval(fetchLiveSessions, 10000);
    window.addEventListener("nexora-activity-logged", handleActivity);
    window.addEventListener("nexora-live-sync", handleActivity);
    window.addEventListener("storage", handleActivity);
    return () => {
      clearInterval(liveTimer);
      window.removeEventListener("nexora-activity-logged", handleActivity);
      window.removeEventListener("nexora-live-sync", handleActivity);
      window.removeEventListener("storage", handleActivity);
    };
  }, []);

  const [activityLogs, setActivityLogs] = useState<StaffActivityLog[]>([]);
  const [activeSessions, setActiveSessions] = useState<
    Array<{
      sessionId: string;
      userName: string;
      userEmail: string;
      userRole: string;
      isSuperAdmin?: boolean;
      currentPage: string;
      deviceType: "Mobile" | "Desktop";
      loginAt: string;
      lastSeenAt: string;
    }>
  >([]);
  const [activityStaffFilter, setActivityStaffFilter] = useState("ALL");
  const [activityActionFilter, setActivityActionFilter] = useState("ALL");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIndustry, setSelectedIndustry] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedRentFilter, setSelectedRentFilter] = useState("ALL");

  // Create / Edit Tenant Modal
  const [tenantModalOpen, setTenantModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<PlatformTenant | null>(null);
  const [credentialsTarget, setCredentialsTarget] = useState<PlatformTenant | null>(null);
  const [showCredPassword, setShowCredPassword] = useState(true);

  const generateClientPassword = () => {
    const digits = Math.floor(1000 + Math.random() * 9000);
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const c1 = chars[Math.floor(Math.random() * chars.length)];
    const c2 = chars[Math.floor(Math.random() * chars.length)];
    return `NX-${digits}-${c1}${c2}`;
  };

  const [tenantForm, setTenantForm] = useState({
    name: "",
    slug: "",
    ownerName: "",
    ownerPhone: "",
    ownerEmail: "",
    loginUserId: "",
    loginPassword: "",
    industryMode: "RESTAURANT" as BusinessMode,
    planId: "plan-pro",
    monthlyFee: "1000",
    status: "ACTIVE" as TenantStatus,
    rentStatus: "PAID" as RentStatus,
    nextBillingDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
    branches: "1",
    users: "5",
    modules: {
      pos: true,
      kds: true,
      inventory: true,
      accounting: true,
      aiAdvisor: true,
    },
  });

  // Delete Tenant Confirmation
  const [deleteTarget, setDeleteTarget] = useState<PlatformTenant | null>(null);

  // Factory Reset Confirmation
  const [resetTarget, setResetTarget] = useState<PlatformTenant | null>(null);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  // Load real tenants & payments from API when authenticated as SuperAdmin
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [tenantsRes, paymentsRes] = await Promise.all([
          api.get("/api/v1/subscriptions/admin/tenants"),
          api.get("/api/v1/subscriptions/admin/payments"),
        ]);
        if (!mounted) return;
        const apiTenants = tenantsRes.data?.data;
        if (Array.isArray(apiTenants) && apiTenants.length > 0) {
          setTenants(
            apiTenants.map((t: Record<string, unknown>) => {
              const sub = (t.subscription ?? {}) as Record<string, unknown>;
              const plan = (sub.plan ?? {}) as Record<string, unknown>;
              const counts = (t._count ?? {}) as Record<string, number>;
              const settings = (t.settings ?? {}) as Record<string, unknown>;
              const mods = (settings.modules ?? {}) as Record<string, boolean>;
              const nextEnd = sub.currentPeriodEnd
                ? String(sub.currentPeriodEnd).split("T")[0]
                : new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
              const isOverdue = new Date(nextEnd) < new Date();
              return {
                id: String(t.id),
                name: String(t.name),
                slug: String(t.slug),
                ownerName: String(settings.ownerName ?? t.name),
                ownerPhone: String(t.phone ?? "—"),
                ownerEmail: String(t.email),
                industryMode: (t.industryMode as BusinessMode) ?? "RESTAURANT",
                planId: String(plan.slug ? `plan-${plan.slug}` : "plan-pro"),
                planName: String(plan.name ?? "Pro Business"),
                monthlyFee: Number(sub.amount ?? plan.monthlyPrice ?? 1000),
                status: (t.status as TenantStatus) ?? "ACTIVE",
                rentStatus:
                  t.status === "SUSPENDED"
                    ? "OVERDUE"
                    : isOverdue
                    ? "DUE"
                    : "PAID",
                nextBillingDate: nextEnd,
                lastPaidDate: sub.updatedAt
                  ? String(sub.updatedAt).split("T")[0]
                  : "—",
                branches: counts.branches ?? 1,
                users: counts.users ?? 1,
                joinedDate: String(t.createdAt).split("T")[0],
                modules: {
                  pos: mods.pos ?? true,
                  kds: mods.kds ?? true,
                  inventory: mods.inventory ?? true,
                  accounting: mods.accounting ?? true,
                  aiAdvisor: mods.aiAdvisor ?? true,
                },
              } satisfies PlatformTenant;
            })
          );
        }
        const apiPayments = paymentsRes.data?.data;
        if (Array.isArray(apiPayments) && apiPayments.length > 0) {
          setPayments(apiPayments);
        }
      } catch {
        // Keep local demo state if backend is offline or unauthenticated
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Collect Rent Modal
  const [collectTarget, setCollectTarget] = useState<PlatformTenant | null>(null);
  const [collectForm, setCollectForm] = useState({
    amount: "1000",
    monthsCovered: "1",
    method: "BKASH" as RentPaymentRecord["method"],
    trxId: "",
    note: "",
  });

  // Plan Create/Edit Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    monthlyFee: "500",
    maxBranches: "1",
    maxUsers: "5",
    featuresText: "POS Billing, Thermal Receipt, Inventory",
  });

  // Open Create Tenant Modal
  const openCreateTenant = () => {
    setEditingTenant(null);
    const defaultPlan = plans[2] || plans[0];
    setTenantForm({
      name: "",
      slug: "",
      ownerName: "",
      ownerPhone: "",
      ownerEmail: "",
      loginUserId: "",
      loginPassword: generateClientPassword(),
      industryMode: "RESTAURANT",
      planId: defaultPlan?.id || "plan-pro",
      monthlyFee: String(defaultPlan?.monthlyFee || 1000),
      status: "ACTIVE",
      rentStatus: "PAID",
      nextBillingDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
      branches: "1",
      users: String(defaultPlan?.maxUsers || 5),
      modules: { pos: true, kds: true, inventory: true, accounting: true, aiAdvisor: true },
    });
    setTenantModalOpen(true);
  };

  // Open Edit Tenant Modal
  const openEditTenant = (t: PlatformTenant) => {
    setEditingTenant(t);
    setTenantForm({
      name: t.name,
      slug: t.slug,
      ownerName: t.ownerName,
      ownerPhone: t.ownerPhone,
      ownerEmail: t.ownerEmail,
      loginUserId: t.loginUserId || t.ownerEmail || `${t.slug}@nexora.pos`,
      loginPassword: t.loginPassword || generateClientPassword(),
      industryMode: t.industryMode,
      planId: t.planId,
      monthlyFee: String(t.monthlyFee),
      status: t.status,
      rentStatus: t.rentStatus,
      nextBillingDate: t.nextBillingDate,
      branches: String(t.branches),
      users: String(t.users),
      modules: { ...t.modules },
    });
    setTenantModalOpen(true);
  };

  // Save Tenant (Add or Edit)
  const handleSaveTenant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantForm.name.trim() || !tenantForm.slug.trim()) {
      toast.error(isBn ? "ব্যবসার নাম ও স্লাগ দিন" : "Business name and slug are required");
      return;
    }

    const chosenPlan = plans.find((p) => p.id === tenantForm.planId);
    const fee = Math.max(0, parseInt(tenantForm.monthlyFee, 10) || 0);
    const branchesCount = Math.max(1, parseInt(tenantForm.branches, 10) || 1);
    const usersCount = Math.max(1, parseInt(tenantForm.users, 10) || 1);

    const cleanSlug = tenantForm.slug.toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const resolvedUserId =
      tenantForm.loginUserId.trim() ||
      tenantForm.ownerEmail.trim() ||
      `${cleanSlug}@nexora.pos`;
    const resolvedPassword = tenantForm.loginPassword.trim() || generateClientPassword();

    if (editingTenant) {
      updateTenants((prev) =>
        prev.map((t) =>
          t.id === editingTenant.id
            ? {
                ...t,
                name: tenantForm.name.trim(),
                slug: cleanSlug,
                ownerName: tenantForm.ownerName.trim() || t.ownerName,
                ownerPhone: tenantForm.ownerPhone.trim() || t.ownerPhone,
                ownerEmail: tenantForm.ownerEmail.trim() || resolvedUserId,
                loginUserId: resolvedUserId,
                loginPassword: resolvedPassword,
                industryMode: tenantForm.industryMode,
                planId: tenantForm.planId,
                planName: chosenPlan?.name || t.planName,
                monthlyFee: fee,
                status: tenantForm.status,
                rentStatus: tenantForm.rentStatus,
                nextBillingDate: tenantForm.nextBillingDate,
                branches: branchesCount,
                users: usersCount,
                modules: { ...tenantForm.modules },
              }
            : t
        )
      );
      toast.success(
        isBn
          ? `"${tenantForm.name}" সফলভাবে আপডেট করা হয়েছে`
          : `Updated "${tenantForm.name}" successfully`
      );
    } else {
      const todayStr = new Date().toISOString().split("T")[0];
      const created: PlatformTenant = {
        id: `t-${Date.now()}`,
        name: tenantForm.name.trim(),
        slug: cleanSlug,
        ownerName: tenantForm.ownerName.trim() || "Business Owner",
        ownerPhone: tenantForm.ownerPhone.trim() || "+880 1700-000000",
        ownerEmail: tenantForm.ownerEmail.trim() || resolvedUserId,
        loginUserId: resolvedUserId,
        loginPassword: resolvedPassword,
        industryMode: tenantForm.industryMode,
        planId: tenantForm.planId,
        planName: chosenPlan?.name || "Custom",
        monthlyFee: fee,
        status: tenantForm.status,
        rentStatus: tenantForm.rentStatus,
        nextBillingDate: tenantForm.nextBillingDate,
        lastPaidDate: tenantForm.rentStatus === "PAID" ? todayStr : "—",
        branches: branchesCount,
        users: usersCount,
        joinedDate: todayStr,
        modules: { ...tenantForm.modules },
      };
      updateTenants((prev) => [created, ...prev]);
      setCredentialsTarget(created);
      toast.success(
        isBn
          ? `নতুন ব্যবসা "${created.name}" যুক্ত হয়েছে ও লগইন আইডি তৈরি হয়েছে!`
          : `Provisioned "${created.name}" with client login credentials!`
      );
    }
    setTenantModalOpen(false);
  };

  // Delete Tenant
  const confirmDeleteTenant = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    try {
      await api.delete(`/api/v1/subscriptions/admin/tenants/${target.id}`);
    } catch {
      // Fallback to local state update in demo mode
    }
    updateTenants((prev) => prev.filter((t) => t.id !== target.id));
    updatePayments((prev) => prev.filter((p) => p.tenantId !== target.id));
    toast.success(
      isBn
        ? `"${target.name}" ডিলিট করা হয়েছে`
        : `Deleted "${target.name}" permanently`
    );
    setDeleteTarget(null);
  };

  // Factory Reset Tenant Data (Wipe Sales, Inventory, Customers, Accounting -> Fresh App)
  const confirmResetTenant = async () => {
    if (!resetTarget || resetConfirmText.trim().toUpperCase() !== "RESET") return;
    const target = resetTarget;
    setIsResetting(true);
    try {
      await api.post(`/api/v1/subscriptions/admin/tenants/${target.id}/reset`);
      performFullFactoryReset();
      updatePayments((prev) => prev.filter((p) => p.tenantId !== target.id));
      toast.success(
        isBn
          ? `"${target.name}"-এর সকল সেলস, ইনভেন্টরি ও পুরনো ডেটা মুছে নতুন অ্যাপ তৈরি করা হয়েছে!`
          : `Factory reset complete for "${target.name}" — app is now completely fresh!`
      );
    } catch {
      performFullFactoryReset();
      updatePayments((prev) => prev.filter((p) => p.tenantId !== target.id));
      toast.success(
        isBn
          ? `"${target.name}"-এর লোকাল ডেটা রিসেট করা হয়েছে (নতুন অ্যাপ মোড)।`
          : `Reset "${target.name}" to fresh state locally.`
      );
    } finally {
      setIsResetting(false);
      setResetTarget(null);
      setResetConfirmText("");
    }
  };

  // Toggle Suspend / Active
  const toggleStatus = async (id: string) => {
    const existing = tenants.find((t) => t.id === id);
    if (!existing) return;
    const next: TenantStatus = existing.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    try {
      await api.patch(`/api/v1/subscriptions/admin/tenants/${id}/status`, {
        status: next,
      });
    } catch {
      // Fallback to local state update
    }
    updateTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: next } : t))
    );
    const curSub = getSubscriptionState();
    saveSubscriptionState({
      ...curSub,
      status: next === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
    });
    toast.success(
      isBn
        ? `${existing.name} এখন ${next === "ACTIVE" ? "সক্রিয় (ACTIVE)" : "স্থগিত (SUSPENDED)"}`
        : `${existing.name} is now ${next}`
    );
  };

  // Open Collect Rent Modal
  const openCollectRent = (t: PlatformTenant) => {
    setCollectTarget(t);
    setCollectForm({
      amount: String(t.monthlyFee),
      monthsCovered: "1",
      method: "BKASH",
      trxId: `TRX-${Math.floor(100000 + Math.random() * 900000)}`,
      note: `${t.planName} monthly subscription`,
    });
  };

  // Record Rent Payment
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;

    const amt = Math.max(0, parseInt(collectForm.amount, 10) || 0);
    const months = Math.max(1, parseInt(collectForm.monthsCovered, 10) || 1);
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    // Extend next billing date
    const baseDate = new Date(collectTarget.nextBillingDate);
    const startFrom = isNaN(baseDate.getTime()) || baseDate < today ? today : baseDate;
    const nextDate = new Date(startFrom);
    nextDate.setMonth(nextDate.getMonth() + months);
    let nextBillingStr = nextDate.toISOString().split("T")[0];
    const finalTrxId = collectForm.trxId.trim() || `TXN-${Date.now().toString().slice(-6)}`;

    try {
      const { data } = await api.post(
        `/api/v1/subscriptions/admin/tenants/${collectTarget.id}/payments`,
        {
          amount: amt,
          monthsCovered: months,
          method: collectForm.method,
          trxId: finalTrxId,
          note: collectForm.note.trim() || undefined,
        }
      );
      if (data?.data?.nextBillingDate) {
        nextBillingStr = data.data.nextBillingDate;
      }
    } catch {
      // Fallback to local state update
    }

    const newPayment: RentPaymentRecord = {
      id: `pay-${Date.now()}`,
      tenantId: collectTarget.id,
      tenantName: collectTarget.name,
      amount: amt,
      monthsCovered: months,
      method: collectForm.method,
      trxId: collectForm.trxId.trim() || `TXN-${Date.now().toString().slice(-6)}`,
      paidAt: today.toLocaleString("en-BD", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }),
      note: collectForm.note.trim(),
    };

    updatePayments((prev) => [newPayment, ...prev]);
    updateTenants((prev) =>
      prev.map((t) =>
        t.id === collectTarget.id
          ? {
              ...t,
              status: "ACTIVE",
              rentStatus: "PAID",
              lastPaidDate: todayStr,
              nextBillingDate: nextBillingStr,
            }
          : t
      )
    );

    toast.success(
      isBn
        ? `${collectTarget.name} থেকে ৳${amt} ভাড়া গ্রহণ সফল! মেয়াদ ${nextBillingStr} পর্যন্ত বাড়ানো হয়েছে।`
        : `Collected ৳${amt} from ${collectTarget.name}. Renewed until ${nextBillingStr}!`
    );
    const curSub = getSubscriptionState();
    saveSubscriptionState({
      ...curSub,
      status: "ACTIVE",
      expiresAt: nextDate.toISOString(),
      lastPaymentDate: today.toISOString(),
      lastPaymentMethod: collectForm.method,
      lastTrxId: collectForm.trxId,
    });
    setCollectTarget(null);
  };

  // Impersonate Tenant
  const handleImpersonate = (tenant: PlatformTenant) => {
    saveBusinessProfile({
      name: tenant.name,
      phone: tenant.ownerPhone || "",
      address: "",
      industryMode: tenant.industryMode,
    });
    const currentSub = getSubscriptionState();
    saveSubscriptionState({
      ...currentSub,
      planName: tenant.planName,
      monthlyFee: tenant.monthlyFee,
      status: tenant.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
      expiresAt: tenant.nextBillingDate
        ? new Date(tenant.nextBillingDate).toISOString()
        : currentSub.expiresAt,
      lastPaymentDate:
        tenant.lastPaidDate && tenant.lastPaidDate !== "—"
          ? new Date(tenant.lastPaidDate).toISOString()
          : currentSub.lastPaymentDate,
    });
    toast.success(
      isBn
        ? `${tenant.name}-এর ড্যাশবোর্ডে প্রবেশ করা হচ্ছে...`
        : `Switching context to ${tenant.name} (${tenant.slug})...`
    );
    setTimeout(() => {
      window.location.href = "/dashboard";
    }, 600);
  };

  // Plan CRUD
  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm({
      name: "",
      monthlyFee: "750",
      maxBranches: "2",
      maxUsers: "8",
      featuresText: "POS Billing, KDS Display, Inventory, Reports",
    });
    setPlanModalOpen(true);
  };

  const openEditPlan = (p: SubscriptionPlan) => {
    setEditingPlan(p);
    setPlanForm({
      name: p.name,
      monthlyFee: String(p.monthlyFee),
      maxBranches: String(p.maxBranches),
      maxUsers: String(p.maxUsers),
      featuresText: p.features.join(", "),
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planForm.name.trim()) return;
    const fee = Math.max(0, parseInt(planForm.monthlyFee, 10) || 0);
    const maxB = Math.max(1, parseInt(planForm.maxBranches, 10) || 1);
    const maxU = Math.max(1, parseInt(planForm.maxUsers, 10) || 1);
    const feats = planForm.featuresText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingPlan) {
      updatePlans((prev) =>
        prev.map((p) =>
          p.id === editingPlan.id
            ? { ...p, name: planForm.name.trim(), monthlyFee: fee, maxBranches: maxB, maxUsers: maxU, features: feats }
            : p
        )
      );
      toast.success(isBn ? "প্যাকেজ আপডেট হয়েছে" : "Subscription plan updated");
    } else {
      const created: SubscriptionPlan = {
        id: `plan-${Date.now()}`,
        name: planForm.name.trim(),
        monthlyFee: fee,
        maxBranches: maxB,
        maxUsers: maxU,
        features: feats,
        badgeColor: "gold",
      };
      updatePlans((prev) => [...prev, created]);
      toast.success(isBn ? "নতুন প্যাকেজ তৈরি হয়েছে" : "New plan created");
    }
    setPlanModalOpen(false);
  };

  const handleDeletePlan = (id: string, name: string) => {
    if (plans.length <= 1) {
      toast.error(isBn ? "অন্তত ১টি প্যাকেজ থাকতে হবে" : "At least 1 plan must remain");
      return;
    }
    updatePlans((prev) => prev.filter((p) => p.id !== id));
    toast.success(isBn ? `"${name}" প্যাকেজ ডিলিট হয়েছে` : `Deleted plan "${name}"`);
  };

  // Filtered Tenants
  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      const q = searchTerm.toLowerCase();
      const matchSearch =
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.ownerName.toLowerCase().includes(q) ||
        t.ownerPhone.includes(searchTerm) ||
        t.ownerEmail.toLowerCase().includes(q);
      const matchInd = selectedIndustry === "ALL" || t.industryMode === selectedIndustry;
      const matchStat = selectedStatus === "ALL" || t.status === selectedStatus;
      const matchRent = selectedRentFilter === "ALL" || t.rentStatus === selectedRentFilter;
      return matchSearch && matchInd && matchStat && matchRent;
    });
  }, [tenants, searchTerm, selectedIndustry, selectedStatus, selectedRentFilter]);

  // Metrics
  const metrics = useMemo(() => {
    const activeMRR = tenants
      .filter((t) => t.status !== "SUSPENDED")
      .reduce((sum, t) => sum + t.monthlyFee, 0);
    const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);
    const dueCount = tenants.filter((t) => t.rentStatus === "DUE" || t.rentStatus === "OVERDUE").length;
    const dueAmount = tenants
      .filter((t) => t.rentStatus === "DUE" || t.rentStatus === "OVERDUE")
      .reduce((sum, t) => sum + t.monthlyFee, 0);
    const activeCount = tenants.filter((t) => t.status === "ACTIVE").length;
    return { activeMRR, totalCollected, dueCount, dueAmount, activeCount };
  }, [tenants, payments]);

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm text-navy-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm";

  if (authChecked && isAuthenticated && user && !user.isSuperAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
        <div className="max-w-md w-full bg-navy-900 border border-red-500/30 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-white">
            {isBn ? "শুধুমাত্র সুপার অ্যাডমিনের জন্য সংরক্ষিত" : "Super Admin Access Restricted"}
          </h2>
          <p className="text-xs text-slate-400">
            {isBn
              ? "এই প্যানেলে প্রবেশ করতে হলে মূল সুপার অ্যাডমিন জিমেইল দিয়ে লগইন করতে হবে।"
              : "Please sign in with your main Super Admin Gmail account to control outlets and client access."}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              href="/dashboard"
              className="px-4 py-2 rounded-xl border border-navy-700 text-xs font-bold text-slate-300 hover:text-white"
            >
              {isBn ? "ড্যাশবোর্ডে ফিরুন" : "Back to Dashboard"}
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-extrabold"
            >
              {isBn ? "সুপার অ্যাডমিন লগইন" : "Super Admin Login"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/70 dark:bg-navy-950 p-4 sm:p-6 md:p-8 pb-16">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-navy-900/90 p-5 rounded-2xl border border-gray-100 dark:border-navy-700 shadow-card">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="p-2.5 rounded-xl bg-gray-50 dark:bg-navy-800 border border-gray-200 dark:border-navy-700 text-gray-600 dark:text-navy-300 hover:border-gold-500 transition-all"
              title={isBn ? "ড্যাশবোর্ডে ফিরুন" : "Back to Dashboard"}
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="w-11 h-11 rounded-2xl bg-navy-900 text-gold-400 border border-gold-500/30 flex items-center justify-center shadow-md">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-navy-900 dark:text-white">
                  {isBn ? "NEXORA সুপার অ্যাডমিন কন্ট্রোল সেন্টার" : "NEXORA SaaS Super Admin"}
                </h1>
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-gold-500 text-navy-950 uppercase tracking-widest">
                  MASTER CONTROL
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
                {isBn
                  ? "সকল ভাড়া নেওয়া রেস্টুরেন্ট/দোকান নিয়ন্ত্রণ, মাসিক ভাড়া সংগ্রহ (৳৫০০–৳১,০০০+) ও সম্পূর্ণ এডিট/ডিলিট ক্ষমতা"
                  : "Control all rented businesses, collect monthly SaaS rent (৳500–৳1,000+), and manage full edit/delete permissions"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const cur = getSubscriptionState();
                const past = new Date();
                past.setDate(past.getDate() - 1);
                saveSubscriptionState({
                  ...cur,
                  status: "EXPIRED",
                  expiresAt: past.toISOString(),
                });
                toast.success(
                  isBn
                    ? "মাস শেষের অটো-লক চালু করা হয়েছে! এখন /dashboard বা /pos এ গেলে পেমেন্ট গেটওয়ে লক স্ক্রিন দেখতে পাবেন।"
                    : "Simulated month-end expiry! Visit /dashboard or /pos to see the Auto-Lock & Payment Unlock screen."
                );
              }}
              className="px-3.5 py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-all flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              {isBn ? "অটো-লক টেস্ট (Expire)" : "Test Auto-Lock"}
            </button>

            <button
              type="button"
              onClick={() => setLanguage(isBn ? "en" : "bn")}
              className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-navy-700 bg-gray-50 dark:bg-navy-800 text-xs font-bold text-navy-900 dark:text-white hover:border-gold-500 transition-all"
            >
              {isBn ? "🌐 English" : "🌐 বাংলা"}
            </button>

            <button
              type="button"
              onClick={openCreateTenant}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-extrabold shadow-md transition-all"
            >
              <Plus className="w-4 h-4" />
              {isBn ? "নতুন ব্যবসা যোগ করুন" : "Add New Business"}
            </button>
          </div>
        </header>

        {/* Global SaaS Platform Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-navy-800 rounded-2xl p-5 shadow-card border border-gray-100 dark:border-navy-700 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                {isBn ? "মাসিক মোট ভাড়া (MRR)" : "Monthly Rent (MRR)"}
              </span>
              <DollarSign className="w-4 h-4 text-gold-500" />
            </div>
            <p className="text-2xl font-black text-navy-900 dark:text-white">
              ৳{metrics.activeMRR.toLocaleString("en-US")}
              <span className="text-xs font-semibold text-gray-400">/{isBn ? "মাস" : "mo"}</span>
            </p>
            <p className="text-[11px] text-emerald-600 font-bold">
              {isBn ? `${metrics.activeCount}টি সক্রিয় ব্যবসা থেকে` : `From ${metrics.activeCount} active businesses`}
            </p>
          </div>

          <div className="bg-white dark:bg-navy-800 rounded-2xl p-5 shadow-card border border-gray-100 dark:border-navy-700 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                {isBn ? "সর্বমোট সংগৃহীত ভাড়া" : "Rent Collected"}
              </span>
              <Receipt className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-black text-emerald-600">
              ৳{metrics.totalCollected.toLocaleString("en-US")}
            </p>
            <p className="text-[11px] text-gray-400">
              {payments.length} {isBn ? "টি পেমেন্ট রেকর্ড" : "recorded payments"}
            </p>
          </div>

          <div className="bg-white dark:bg-navy-800 rounded-2xl p-5 shadow-card border border-gray-100 dark:border-navy-700 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                {isBn ? "বকেয়া / ডিউ ভাড়া" : "Due / Overdue Rent"}
              </span>
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-2xl font-black text-amber-500">
              ৳{metrics.dueAmount.toLocaleString("en-US")}
            </p>
            <p className="text-[11px] text-amber-600 font-semibold">
              {metrics.dueCount} {isBn ? "টি ব্যবসার ভাড়া বাকি" : "businesses pending payment"}
            </p>
          </div>

          <div className="bg-white dark:bg-navy-800 rounded-2xl p-5 shadow-card border border-gray-100 dark:border-navy-700 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                {isBn ? "মোট ক্লায়েন্ট ও নোড" : "Total Clients & Nodes"}
              </span>
              <Layers className="w-4 h-4 text-blue-500" />
            </div>
            <p className="text-2xl font-black text-navy-900 dark:text-white">
              {tenants.length} {isBn ? "ব্যবসা" : "Tenants"}
            </p>
            <p className="text-[11px] text-gray-400">
              {tenants.reduce((s, t) => s + t.branches, 0)} {isBn ? "টি শাখা" : "Outlets"} ·{" "}
              {tenants.reduce((s, t) => s + t.users, 0)} {isBn ? "জন ইউজার" : "Users"}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-navy-800 p-1.5 rounded-2xl border border-gray-100 dark:border-navy-700 shadow-sm w-fit">
          <button
            type="button"
            onClick={() => setActiveTab("tenants")}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all",
              activeTab === "tenants"
                ? "bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950 shadow"
                : "text-gray-600 dark:text-navy-300 hover:bg-gray-100 dark:hover:bg-navy-700"
            )}
          >
            <Building2 className="w-4 h-4" />
            <span>{isBn ? `সকল ব্যবসা (${tenants.length})` : `All Businesses (${tenants.length})`}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("payments")}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all",
              activeTab === "payments"
                ? "bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950 shadow"
                : "text-gray-600 dark:text-navy-300 hover:bg-gray-100 dark:hover:bg-navy-700"
            )}
          >
            <CreditCard className="w-4 h-4" />
            <span>{isBn ? `মাসিক ভাড়া ও পেমেন্ট (${payments.length})` : `Rent & Payments (${payments.length})`}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("plans")}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all",
              activeTab === "plans"
                ? "bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950 shadow"
                : "text-gray-600 dark:text-navy-300 hover:bg-gray-100 dark:hover:bg-navy-700"
            )}
          >
            <Sliders className="w-4 h-4" />
            <span>{isBn ? `সাবস্ক্রিপশন প্যাকেজ (${plans.length})` : `Rental Plans (${plans.length})`}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("admins")}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all",
              activeTab === "admins"
                ? "bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950 shadow"
                : "text-gray-600 dark:text-navy-300 hover:bg-gray-100 dark:hover:bg-navy-700"
            )}
          >
            <Shield className="w-4 h-4" />
            <span>{isBn ? `সুপার অ্যাডমিন (${superAdmins.length})` : `Super Admins (${superAdmins.length})`}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActivityLogs(getStaffActivityLogs());
              setActiveTab("activity");
            }}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all",
              activeTab === "activity"
                ? "bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950 shadow"
                : "text-gray-600 dark:text-navy-300 hover:bg-gray-100 dark:hover:bg-navy-700"
            )}
          >
            <Activity className="w-4 h-4" />
            <span>
              {isBn
                ? `লাইভ ইউজার ও অ্যাক্টিভিটি (${activeSessions.filter((s) => Date.now() - new Date(s.lastSeenAt).getTime() < 90000).length} অনলাইন • ${activityLogs.length})`
                : `Live Users & Activity (${activeSessions.filter((s) => Date.now() - new Date(s.lastSeenAt).getTime() < 90000).length} Online • ${activityLogs.length})`}
            </span>
          </button>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* TAB 1: TENANT DIRECTORY (FULL ADD / EDIT / DELETE / RENT / SUSPEND) */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "tenants" && (
          <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-gold-500" />
                {isBn ? "সকল ভাড়াটিয়া ব্যবসা তালিকা" : "Platform Tenant Directory"}
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    type="text"
                    placeholder={isBn ? "নাম, ফোন বা স্লাগ খুঁজুন..." : "Search name, phone, slug..."}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-gold-500 w-48 sm:w-56"
                  />
                </div>

                <select
                  value={selectedIndustry}
                  onChange={(e) => setSelectedIndustry(e.target.value)}
                  className="py-1.5 px-2.5 rounded-lg border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs text-navy-900 dark:text-white"
                >
                  <option value="ALL">{isBn ? "সব ধরন" : "All Industries"}</option>
                  <option value="RESTAURANT">Restaurant</option>
                  <option value="CAFE">Coffee Shop / Café</option>
                  <option value="BAKERY">Bakery</option>
                  <option value="SUPERMARKET">Super Shop</option>
                  <option value="RETAIL">Retail Store</option>
                  <option value="HOTEL">Hotel</option>
                </select>

                <select
                  value={selectedRentFilter}
                  onChange={(e) => setSelectedRentFilter(e.target.value)}
                  className="py-1.5 px-2.5 rounded-lg border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs text-navy-900 dark:text-white"
                >
                  <option value="ALL">{isBn ? "ভাড়ার অবস্থা: সব" : "All Rent Status"}</option>
                  <option value="PAID">{isBn ? "পরিশোধিত (PAID)" : "Paid"}</option>
                  <option value="DUE">{isBn ? "বকেয়া (DUE)" : "Due"}</option>
                  <option value="OVERDUE">{isBn ? "মেয়াদোত্তীর্ণ (OVERDUE)" : "Overdue"}</option>
                </select>

                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="py-1.5 px-2.5 rounded-lg border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs text-navy-900 dark:text-white"
                >
                  <option value="ALL">{isBn ? "সব স্ট্যাটাস" : "All Statuses"}</option>
                  <option value="ACTIVE">Active</option>
                  <option value="TRIAL">Trial</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-navy-700 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    <th className="py-3 px-3">{isBn ? "ব্যবসা ও মালিক" : "Business & Owner"}</th>
                    <th className="py-3 px-3">{isBn ? "ধরন" : "Type"}</th>
                    <th className="py-3 px-3">{isBn ? "প্যাকেজ ও মাসিক ভাড়া" : "Plan & Monthly Rent"}</th>
                    <th className="py-3 px-3">{isBn ? "ভাড়া ও মেয়াদ" : "Rent & Next Due"}</th>
                    <th className="py-3 px-3">{isBn ? "স্ট্যাটাস" : "Status"}</th>
                    <th className="py-3 px-3 text-right">{isBn ? "সুপার অ্যাডমিন অ্যাকশন" : "Super Admin Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-navy-700">
                  {filteredTenants.map((t) => (
                    <tr key={t.id} className="hover:bg-gray-50/50 dark:hover:bg-navy-900/30">
                      <td className="py-3.5 px-3">
                        <div>
                          <p className="font-bold text-xs text-navy-900 dark:text-white">
                            {t.name}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-navy-300">
                            {t.ownerName} · <span className="font-mono">{t.ownerPhone}</span>
                          </p>
                          <p className="text-[10px] font-mono text-gray-400">
                            {t.slug}.nexorapos.com · {t.branches} {isBn ? "শাখা" : "outlets"}, {t.users} {isBn ? "ইউজার" : "users"}
                          </p>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-navy-50 dark:bg-navy-900 text-navy-800 dark:text-navy-200 border border-gray-200 dark:border-navy-700">
                          {t.industryMode}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="space-y-0.5">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gold-500/10 text-gold-600 dark:text-gold-400 border border-gold-500/30 inline-block">
                            {t.planName}
                          </span>
                          <p className="text-xs font-extrabold text-navy-900 dark:text-white">
                            ৳{t.monthlyFee.toLocaleString("en-US")}/{isBn ? "মাস" : "mo"}
                          </p>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="space-y-1">
                          <span
                            className={cn(
                              "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase inline-block",
                              t.rentStatus === "PAID" && "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20",
                              t.rentStatus === "DUE" && "bg-amber-500/10 text-amber-600 border border-amber-500/20",
                              t.rentStatus === "OVERDUE" && "bg-red-500/10 text-red-600 border border-red-500/20"
                            )}
                          >
                            {t.rentStatus}
                          </span>
                          <p className="text-[11px] text-gray-500 dark:text-navy-300 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {t.nextBillingDate}
                          </p>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span
                          className={cn(
                            "text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase",
                            t.status === "ACTIVE" && "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20",
                            t.status === "TRIAL" && "bg-blue-500/10 text-blue-600 border border-blue-500/20",
                            t.status === "SUSPENDED" && "bg-red-500/10 text-red-600 border border-red-500/20"
                          )}
                        >
                          {t.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {/* Collect Rent */}
                          <button
                            type="button"
                            onClick={() => openCollectRent(t)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-all"
                            title={isBn ? "মাসিক ভাড়া গ্রহণ করুন" : "Collect Monthly Rent"}
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            {isBn ? "ভাড়া নিন" : "Collect"}
                          </button>

                          {/* Client Login Credentials */}
                          <button
                            type="button"
                            onClick={() => {
                              if (!t.loginUserId || !t.loginPassword) {
                                const updatedUserId = t.loginUserId || t.ownerEmail || `${t.slug}@nexora.pos`;
                                const updatedPassword = t.loginPassword || generateClientPassword();
                                const updated = { ...t, loginUserId: updatedUserId, loginPassword: updatedPassword };
                                updateTenants((prev) => prev.map((x) => (x.id === t.id ? updated : x)));
                                setCredentialsTarget(updated);
                              } else {
                                setCredentialsTarget(t);
                              }
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-500 hover:text-white transition-all"
                            title={isBn ? "ক্লায়েন্ট ইউজার আইডি ও পাসওয়ার্ড দেখুন" : "View Client User ID & Password"}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            {isBn ? "আইডি/পাস" : "Access"}
                          </button>

                          {/* Impersonate */}
                          <button
                            type="button"
                            onClick={() => handleImpersonate(t)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-gold-500/10 text-gold-600 hover:bg-gold-500 hover:text-navy-950 transition-all"
                            title={isBn ? "ড্যাশবোর্ডে প্রবেশ করুন" : "Login as Tenant"}
                          >
                            <LogIn className="w-3.5 h-3.5" />
                            {isBn ? "প্রবেশ" : "Enter"}
                          </button>

                          {/* Edit Tenant */}
                          <button
                            type="button"
                            onClick={() => openEditTenant(t)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-blue-500/10 text-blue-600 hover:bg-blue-500 hover:text-white transition-all"
                            title={isBn ? "এডিট করুন" : "Edit Tenant"}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Suspend / Activate */}
                          <button
                            type="button"
                            onClick={() => toggleStatus(t.id)}
                            className={cn(
                              "inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg transition-all",
                              t.status === "SUSPENDED"
                                ? "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500 hover:text-white"
                                : "bg-amber-500/10 text-amber-600 hover:bg-amber-500 hover:text-white"
                            )}
                            title={t.status === "SUSPENDED" ? "Activate" : "Suspend"}
                          >
                            {t.status === "SUSPENDED" ? (
                              <Unlock className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {/* Factory Reset Tenant Data */}
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(t);
                              setResetConfirmText("");
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-purple-500/10 text-purple-600 hover:bg-purple-500 hover:text-white transition-all"
                            title={
                              isBn
                                ? "ডেটা রিসেট (নতুন অ্যাপ করুন)"
                                : "Factory Reset Data (Fresh App)"
                            }
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Tenant */}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(t)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white transition-all"
                            title={isBn ? "ডিলিট করুন" : "Delete Tenant"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredTenants.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-gray-400">
                        {isBn ? "কোনো ব্যবসা পাওয়া যায়নি" : "No matching businesses found"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: MONTHLY RENT & PAYMENT LEDGER                                */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "payments" && (
          <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-5">
            {/* Official Platform Receiver Accounts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-black text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                    <Landmark className="w-4 h-4" /> BRAC Bank PLC (COXS BAZAR BRANCH)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText("2071098520001");
                      toast.success("Account Number copied: 2071098520001");
                    }}
                    className="text-[11px] font-bold text-blue-600 flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <p className="font-bold text-navy-900 dark:text-white">
                  A/C Name: Caffinity The Coffee Academy & Roastery
                </p>
                <p className="font-mono text-gray-600 dark:text-navy-200">
                  A/C No: <strong>2071098520001</strong> | Routing: <strong>060220170</strong> | SWIFT: <strong>BRAKBDDH</strong>
                </p>
              </div>
              <div className="p-4 rounded-xl bg-pink-500/5 border border-pink-500/20 space-y-1.5 text-xs flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="font-black text-pink-600 dark:text-pink-400 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4" /> bKash Payment Account
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText("01749498415");
                      toast.success("bKash Number copied: 01749498415");
                    }}
                    className="text-[11px] font-bold text-pink-600 flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <p className="text-lg font-mono font-black text-navy-900 dark:text-white">
                  01749498415
                </p>
                <p className="text-[11px] text-gray-500 dark:text-navy-300">
                  Auto-verified from owner billing checkout (/settings/billing)
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-emerald-500" />
                  {isBn ? "মাসিক ভাড়া সংগ্রহের হিসাব" : "Monthly SaaS Rent & Payment Ledger"}
                </h2>
                <p className="text-xs text-gray-400">
                  {isBn
                    ? "কোন রেস্টুরেন্ট বা দোকান কবে কত টাকা ভাড়া দিয়েছে তার সম্পূর্ণ রেকর্ড"
                    : "Complete log of monthly subscription payments collected from tenants"}
                </p>
              </div>
              {payments.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    updatePayments(() => []);
                    toast.success(isBn ? "সকল পেমেন্ট রেকর্ড মুছে ফেলা হয়েছে" : "Cleared all rent payment records");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white text-xs font-bold transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {isBn ? "সব পেমেন্ট মুছুন" : "Clear All Payments"}
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-navy-700 text-[11px] font-bold text-gray-400 uppercase">
                    <th className="py-3 px-3">{isBn ? "ব্যবসার নাম" : "Business"}</th>
                    <th className="py-3 px-3">{isBn ? "পরিমাণ" : "Amount"}</th>
                    <th className="py-3 px-3">{isBn ? "সময়কাল" : "Duration"}</th>
                    <th className="py-3 px-3">{isBn ? "মাধ্যম ও TrxID" : "Method & TrxID"}</th>
                    <th className="py-3 px-3">{isBn ? "তারিখ" : "Paid At"}</th>
                    <th className="py-3 px-3">{isBn ? "নোট" : "Note"}</th>
                    <th className="py-3 px-3 text-right">{isBn ? "অ্যাকশন" : "Action"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-navy-700">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50/50 dark:hover:bg-navy-900/30">
                      <td className="py-3 px-3 font-bold text-xs text-navy-900 dark:text-white">
                        {p.tenantName}
                      </td>
                      <td className="py-3 px-3 font-extrabold text-emerald-600">
                        ৳{p.amount.toLocaleString("en-US")}
                      </td>
                      <td className="py-3 px-3 text-xs text-gray-600 dark:text-navy-300">
                        {p.monthsCovered} {isBn ? "মাস" : "Month(s)"}
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-navy-100 dark:bg-navy-900 text-navy-800 dark:text-navy-200 mr-2">
                          {p.method}
                        </span>
                        <span className="text-xs font-mono text-gray-400">{p.trxId}</span>
                      </td>
                      <td className="py-3 px-3 text-xs text-gray-500">{p.paidAt}</td>
                      <td className="py-3 px-3 text-xs text-gray-400">{p.note || "—"}</td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            updatePayments((prev) => prev.filter((item) => item.id !== p.id));
                            toast.success(isBn ? "পেমেন্ট রেকর্ড মুছে ফেলা হয়েছে" : "Payment record deleted");
                          }}
                          className="inline-flex items-center p-1.5 rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white transition-all"
                          title={isBn ? "মুছুন" : "Delete"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-gray-400">
                        {isBn ? "কোনো পেমেন্ট রেকর্ড নেই" : "No rent payments recorded"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* TAB 3: SUBSCRIPTION PLANS MANAGER (৳500 / ৳600 / ৳1000+ EDITABLE)   */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "plans" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between bg-white dark:bg-navy-800 p-5 rounded-2xl border border-gray-100 dark:border-navy-700 shadow-card">
              <div>
                <h2 className="text-lg font-bold text-navy-900 dark:text-white">
                  {isBn ? "মাসিক ভাড়ার প্যাকেজ সমূহ" : "SaaS Monthly Rental Plans"}
                </h2>
                <p className="text-xs text-gray-400">
                  {isBn
                    ? "আপনার পছন্দমতো প্যাকেজ ও মাসিক চার্জ (৳৫০০, ৳৬০০, ৳১০০০ ইত্যাদি) তৈরি বা পরিবর্তন করুন"
                    : "Create, edit, or delete monthly rental pricing tiers (৳500, ৳600, ৳1000, etc.)"}
                </p>
              </div>
              <button
                type="button"
                onClick={openCreatePlan}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-bold shadow"
              >
                <Plus className="w-4 h-4" />
                {isBn ? "নতুন প্যাকেজ" : "New Plan"}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {plans.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-navy-800 rounded-2xl p-5 border border-gray-100 dark:border-navy-700 shadow-card flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-navy-900 dark:text-white">
                        {p.name}
                      </h3>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditPlan(p)}
                          className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlan(p.id, p.name)}
                          className="p-1.5 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-3xl font-black text-gold-500">
                      ৳{p.monthlyFee.toLocaleString("en-US")}
                      <span className="text-xs font-semibold text-gray-400">/{isBn ? "মাস" : "month"}</span>
                    </p>

                    <p className="text-xs text-gray-500 dark:text-navy-300">
                      Max {p.maxBranches} {isBn ? "শাখা" : "Branches"} · {p.maxUsers} {isBn ? "ইউজার" : "Users"}
                    </p>

                    <ul className="space-y-1.5 pt-2 border-t border-gray-100 dark:border-navy-700">
                      {p.features.map((f, fi) => (
                        <li key={fi} className="text-xs text-gray-600 dark:text-navy-200 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* TAB 4: SUPER ADMIN ACCOUNTS (ADD, EDIT, DELETE EMAIL & PASSWORD)    */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "admins" && (
          <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-navy-700">
              <div>
                <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
                  <Shield className="w-5 h-5 text-gold-500" />
                  {isBn ? "সুপার অ্যাডমিন অ্যাকাউন্টস (জিমেইল ও পাসওয়ার্ড)" : "Super Admin Accounts (Gmail & Password)"}
                </h2>
                <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
                  {isBn
                    ? "এখান থেকে মূল সুপার অ্যাডমিনের জিমেইল ও পাসওয়ার্ড যুক্ত, এডিট এবং ডিলিট করুন"
                    : "Add, edit, or delete Super Admin Gmail credentials that control the entire platform"}
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateAdmin}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-bold shadow"
              >
                <Plus className="w-4 h-4" />
                {isBn ? "নতুন সুপার অ্যাডমিন" : "Add Super Admin"}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-navy-700 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    <th className="py-3 px-3">{isBn ? "নাম ও রোল" : "Name & Role"}</th>
                    <th className="py-3 px-3">{isBn ? "সুপার অ্যাডমিন জিমেইল" : "Admin Gmail / Email"}</th>
                    <th className="py-3 px-3">{isBn ? "পাসওয়ার্ড" : "Password"}</th>
                    <th className="py-3 px-3">{isBn ? "তৈরির তারিখ" : "Created"}</th>
                    <th className="py-3 px-3 text-right">{isBn ? "অ্যাকশন" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-navy-700">
                  {superAdmins.map((sa) => {
                    const isShown = !!visibleAdminPassIds[sa.id];
                    return (
                      <tr key={sa.id} className="hover:bg-gray-50/50 dark:hover:bg-navy-900/30">
                        <td className="py-3.5 px-3">
                          <p className="font-bold text-navy-900 dark:text-white">{sa.name}</p>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold-500/15 text-gold-600 dark:text-gold-400">
                            {sa.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-xs font-bold text-navy-800 dark:text-slate-200">
                          {sa.email}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              {isShown ? sa.password : "••••••••••••"}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setVisibleAdminPassIds((prev) => ({ ...prev, [sa.id]: !prev[sa.id] }))
                              }
                              className="p-1 rounded hover:bg-gray-100 dark:hover:bg-navy-700 text-gray-400"
                              title={isShown ? "Hide" : "Show"}
                            >
                              {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(`Email: ${sa.email}\nPassword: ${sa.password}`);
                                toast.success(isBn ? "অ্যাডমিন ক্রেডেনশিয়াল কপি হয়েছে" : "Admin credentials copied");
                              }}
                              className="p-1 rounded hover:bg-gray-100 dark:hover:bg-navy-700 text-gold-500"
                              title="Copy"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-gray-500 dark:text-navy-300">
                          {sa.createdAt}
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditAdmin(sa)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-blue-500/10 text-blue-600 hover:bg-blue-500 hover:text-white transition-all"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              {isBn ? "এডিট" : "Edit"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAdmin(sa)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {isBn ? "ডিলিট" : "Delete"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* TAB 5: STAFF ACTIVITY LOGS (AUDIT TRAIL BY STAFF ID)                */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "activity" && (
          <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-gold-500" />
                  {isBn
                    ? "স্টাফ অ্যাক্টিভিটি ও অডিট লগ (কার আইডি থেকে কী কাজ হয়েছে)"
                    : "Staff Activity & Audit Trail (Actions by Staff ID)"}
                </h2>
                <p className="text-xs text-gray-500 dark:text-navy-300 mt-1">
                  {isBn
                    ? "টিম মেম্বাররা নিজ নিজ আইডি দিয়ে লগইন করে POS সেল, KOT, ইনভেন্টরি ও খরচ এন্ট্রি করলে এখানে লাইভ রেকর্ড দেখা যাবে।"
                    : "Live audit trail of logins, POS sales, KOT dispatches, inventory adjustments, and expenses recorded per staff member."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await fetch("/api/sync-access", { cache: "no-store" });
                      if (res.ok) {
                        const json = await res.json();
                        if (json?.data?.storeData) importStoreSnapshot(json.data.storeData);
                        if (Array.isArray(json?.data?.activeSessions)) setActiveSessions(json.data.activeSessions);
                      }
                    } catch {}
                    setActivityLogs(getStaffActivityLogs());
                    toast.success(isBn ? "অ্যাক্টিভিটি লগ রিফ্রেশ হয়েছে" : "Activity logs refreshed");
                  }}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-700 dark:text-navy-200 hover:bg-gray-100 dark:hover:bg-navy-700"
                >
                  {isBn ? "রিফ্রেশ" : "Refresh"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(isBn ? "সব স্টাফ অ্যাক্টিভিটি লগ মুছে ফেলতে চান?" : "Clear all staff activity logs?")) return;
                    clearStaffActivityLogs();
                    setActivityLogs([]);
                    toast.success(isBn ? "অ্যাক্টিভিটি লগ মুছে ফেলা হয়েছে" : "Activity logs cleared");
                  }}
                  className="px-3 py-2 rounded-xl bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white text-xs font-bold transition-all"
                >
                  {isBn ? "লগ ক্লিয়ার করুন" : "Clear Logs"}
                </button>
              </div>
            </div>

            {/* Live Active Users & Usage Status */}
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {isBn
                    ? `এখন লগইন করা ও সক্রিয় ইউজার (${activeSessions.filter((s) => Date.now() - new Date(s.lastSeenAt).getTime() < 90000).length} জন অনলাইনে)`
                    : `Live Logged-in Users & Usage Status (${activeSessions.filter((s) => Date.now() - new Date(s.lastSeenAt).getTime() < 90000).length} Online Now)`}
                </h3>
                <span className="text-[11px] text-gray-500 dark:text-navy-300">
                  {isBn ? `মোট সেশন: ${activeSessions.length}` : `Total Sessions: ${activeSessions.length}`}
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-gray-100 dark:border-navy-700 bg-white dark:bg-navy-900/50">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-[10px] font-bold text-gray-500 dark:text-navy-300 uppercase border-b border-gray-100 dark:border-navy-700">
                      <th className="py-2 px-3">{isBn ? "স্ট্যাটাস" : "Status"}</th>
                      <th className="py-2 px-3">{isBn ? "ইউজার ও আইডি" : "User & ID"}</th>
                      <th className="py-2 px-3">{isBn ? "রোল" : "Role"}</th>
                      <th className="py-2 px-3">{isBn ? "ডিভাইস" : "Device"}</th>
                      <th className="py-2 px-3">{isBn ? "বর্তমানে যা ব্যবহার করছে" : "Currently Using"}</th>
                      <th className="py-2 px-3 text-right">{isBn ? "সর্বশেষ সক্রিয়" : "Last Active"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-navy-800 text-xs">
                    {activeSessions.map((sess) => {
                      const isOnlineNow = Date.now() - new Date(sess.lastSeenAt).getTime() < 90000;
                      return (
                        <tr key={sess.sessionId}>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold",
                                isOnlineNow
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  : "bg-gray-200 dark:bg-navy-700 text-gray-500 dark:text-navy-300"
                              )}
                            >
                              <span className={cn("w-1.5 h-1.5 rounded-full", isOnlineNow ? "bg-emerald-500" : "bg-gray-400")} />
                              {isOnlineNow ? (isBn ? "অনলাইন" : "Online") : (isBn ? "নিষ্ক্রিয়" : "Idle")}
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-bold text-navy-900 dark:text-white">{sess.userName}</div>
                            <div className="text-[10px] text-gray-500 dark:text-navy-300 font-mono">{sess.userEmail}</div>
                          </td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-navy-900/10 dark:bg-navy-700 text-navy-800 dark:text-navy-200">
                              {sess.userRole}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-gray-600 dark:text-navy-300">{sess.deviceType}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-gold-600 dark:text-gold-400 font-bold">
                            {sess.currentPage}
                          </td>
                          <td className="py-2 px-3 text-right text-[11px] text-gray-500 dark:text-navy-300 whitespace-nowrap">
                            {new Date(sess.lastSeenAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                          </td>
                        </tr>
                      );
                    })}
                    {activeSessions.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-5 text-center text-gray-400 dark:text-navy-400 text-xs">
                          {isBn ? "এখনো কোনো লাইভ ইউজার সেশন রেকর্ড হয়নি।" : "No live user sessions recorded yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-navy-300 uppercase mb-1">
                  {isBn ? "স্টাফ আইডি / ইমেইল ফিল্টার" : "Filter by Staff ID / Email"}
                </label>
                <select
                  value={activityStaffFilter}
                  onChange={(e) => setActivityStaffFilter(e.target.value)}
                  className={inputCls}
                >
                  <option value="ALL">{isBn ? "সকল স্টাফ" : "All Staff Members"}</option>
                  {Array.from(new Set(activityLogs.map((l) => l.actorEmail))).map((email) => {
                    const match = activityLogs.find((l) => l.actorEmail === email);
                    return (
                      <option key={email} value={email}>
                        {match?.actorName || email} ({email})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-navy-300 uppercase mb-1">
                  {isBn ? "অ্যাকশনের ধরন" : "Filter by Action Type"}
                </label>
                <select
                  value={activityActionFilter}
                  onChange={(e) => setActivityActionFilter(e.target.value)}
                  className={inputCls}
                >
                  <option value="ALL">{isBn ? "সকল অ্যাকশন" : "All Actions"}</option>
                  <option value="LOGIN">LOGIN</option>
                  <option value="POS_SALE">POS_SALE</option>
                  <option value="KOT_SENT">KOT_SENT</option>
                  <option value="INVENTORY_ADJUSTMENT">INVENTORY_ADJUSTMENT</option>
                  <option value="BAZAR_REQUISITION">BAZAR_REQUISITION</option>
                  <option value="EXPENSE_LOGGED">EXPENSE_LOGGED</option>
                </select>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-navy-700">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-navy-900/60 text-[11px] font-bold text-gray-500 dark:text-navy-300 uppercase tracking-wider border-b border-gray-100 dark:border-navy-700">
                    <th className="py-3 px-4">{isBn ? "সময়" : "Time"}</th>
                    <th className="py-3 px-4">{isBn ? "স্টাফ ও আইডি" : "Staff & Login ID"}</th>
                    <th className="py-3 px-4">{isBn ? "রোল" : "Role"}</th>
                    <th className="py-3 px-4">{isBn ? "অ্যাকশন" : "Action"}</th>
                    <th className="py-3 px-4">{isBn ? "বিস্তারিত" : "Details"}</th>
                    <th className="py-3 px-4 text-right">{isBn ? "টাকা" : "Amount"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-navy-700/70 text-xs">
                  {activityLogs
                    .filter((l) => (activityStaffFilter === "ALL" ? true : l.actorEmail === activityStaffFilter))
                    .filter((l) => (activityActionFilter === "ALL" ? true : l.action === activityActionFilter))
                    .map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50/70 dark:hover:bg-navy-900/40">
                        <td className="py-3 px-4 text-gray-500 dark:text-navy-300 whitespace-nowrap">
                          {log.timestamp}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-navy-900 dark:text-white">{log.actorName}</div>
                          <div className="text-[11px] text-gray-500 dark:text-navy-300 font-mono">{log.actorEmail}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-navy-900/10 dark:bg-navy-700 text-navy-800 dark:text-navy-200">
                            {log.actorRole}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                              log.action === "POS_SALE"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : log.action === "EXPENSE_LOGGED"
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                : log.action === "INVENTORY_ADJUSTMENT"
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                : log.action === "KOT_SENT"
                                ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                                : "bg-purple-500/15 text-purple-600 dark:text-purple-400"
                            )}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-700 dark:text-navy-200 max-w-md">
                          {log.details}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-navy-900 dark:text-white whitespace-nowrap">
                          {log.amount !== undefined && log.amount !== ""
                            ? typeof log.amount === "number"
                              ? `৳${log.amount.toLocaleString()}`
                              : String(log.amount).startsWith("৳")
                              ? log.amount
                              : `৳${log.amount}`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  {activityLogs
                    .filter((l) => (activityStaffFilter === "ALL" ? true : l.actorEmail === activityStaffFilter))
                    .filter((l) => (activityActionFilter === "ALL" ? true : l.action === activityActionFilter))
                    .length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-gray-400 dark:text-navy-400 text-xs">
                        {isBn
                          ? "এখনো কোনো স্টাফ অ্যাক্টিভিটি রেকর্ড হয়নি। স্টাফ আইডি দিয়ে লগইন করে POS, KOT, ইনভেন্টরি বা খরচ এন্ট্রি করলে এখানে দেখা যাবে।"
                          : "No staff activity recorded yet. Sign in with a staff ID and perform POS, KOT, inventory, or expense actions to see live logs here."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* MODAL: ADD / EDIT SUPER ADMIN */}
        {adminModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-2xl border border-gray-100 dark:border-navy-700 w-full max-w-md space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-navy-700">
                <h3 className="font-bold text-base text-navy-900 dark:text-white flex items-center gap-2">
                  <Shield className="w-5 h-5 text-gold-500" />
                  {editingAdmin
                    ? isBn ? "সুপার অ্যাডমিন এডিট করুন" : "Edit Super Admin"
                    : isBn ? "নতুন সুপার অ্যাডমিন যুক্ত করুন" : "Add New Super Admin"}
                </h3>
                <button
                  type="button"
                  onClick={() => setAdminModalOpen(false)}
                  className="text-gray-400 hover:text-navy-900 dark:hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveAdmin} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    {isBn ? "অ্যাডমিনের নাম" : "Admin Name"}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Main Owner"
                    value={adminForm.name}
                    onChange={(e) => setAdminForm((f) => ({ ...f, name: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    {isBn ? "সুপার অ্যাডমিন জিমেইল / ইমেইল *" : "Super Admin Gmail / Email *"}
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="yourname@gmail.com"
                    value={adminForm.email}
                    onChange={(e) => setAdminForm((f) => ({ ...f, email: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    {isBn ? "পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *" : "Password (min 6 chars) *"}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="StrongPassword@2026"
                    value={adminForm.password}
                    onChange={(e) => setAdminForm((f) => ({ ...f, password: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    {isBn ? "পদবি / রোল" : "Role"}
                  </label>
                  <input
                    type="text"
                    placeholder="Primary Super Admin"
                    value={adminForm.role}
                    onChange={(e) => setAdminForm((f) => ({ ...f, role: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAdminModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300"
                  >
                    {isBn ? "বাতিল" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow"
                  >
                    {isBn ? "সেভ করুন" : "Save Admin"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* MODAL: ADD / EDIT TENANT                                            */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {tenantModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-2xl border border-gray-100 dark:border-navy-700 w-full max-w-lg space-y-4 my-8">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-navy-700">
                <h3 className="font-bold text-base text-navy-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-gold-500" />
                  {editingTenant
                    ? isBn
                      ? `এডিট করুন: ${editingTenant.name}`
                      : `Edit Business: ${editingTenant.name}`
                    : isBn
                    ? "নতুন ভাড়াটিয়া ব্যবসা যোগ করুন"
                    : "Provision New Business Tenant"}
                </h3>
                <button
                  type="button"
                  onClick={() => setTenantModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveTenant} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "ব্যবসার নাম *" : "Business Name *"}
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Royal Biryani House"
                      value={tenantForm.name}
                      onChange={(e) => {
                        const name = e.target.value;
                        setTenantForm((f) => ({
                          ...f,
                          name,
                          slug: editingTenant ? f.slug : name.toLowerCase().replace(/[^a-z0-9]/g, "-"),
                        }));
                      }}
                      className={inputCls}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "স্লাগ (Subdomain) *" : "Subdomain Slug *"}
                    </label>
                    <input
                      type="text"
                      placeholder="royal-biryani"
                      value={tenantForm.slug}
                      onChange={(e) => setTenantForm((f) => ({ ...f, slug: e.target.value }))}
                      className={inputCls}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "মালিকের নাম" : "Owner Name"}
                    </label>
                    <input
                      type="text"
                      placeholder="Md. Karim"
                      value={tenantForm.ownerName}
                      onChange={(e) => setTenantForm((f) => ({ ...f, ownerName: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "ফোন নম্বর" : "Owner Phone"}
                    </label>
                    <input
                      type="text"
                      placeholder="+880 17..."
                      value={tenantForm.ownerPhone}
                      onChange={(e) => setTenantForm((f) => ({ ...f, ownerPhone: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "ইমেইল" : "Owner Email"}
                    </label>
                    <input
                      type="email"
                      placeholder="owner@shop.com"
                      value={tenantForm.ownerEmail}
                      onChange={(e) => {
                        const emailVal = e.target.value;
                        setTenantForm((f) => ({
                          ...f,
                          ownerEmail: emailVal,
                          loginUserId: !editingTenant && (!f.loginUserId || f.loginUserId === f.ownerEmail) ? emailVal : f.loginUserId,
                        }));
                      }}
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Client Login Credentials (User ID & Password) */}
                <div className="p-3 rounded-xl bg-purple-500/5 border border-purple-500/20 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" />
                      {isBn ? "ক্লায়েন্ট লগইন ইউজার আইডি ও পাসওয়ার্ড" : "Client Login Access (User ID & Password)"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setTenantForm((f) => ({ ...f, loginPassword: generateClientPassword() }))
                      }
                      className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {isBn ? "নতুন পাসওয়ার্ড" : "Generate"}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 dark:text-navy-200 mb-1">
                        {isBn ? "লগইন ইউজার আইডি / ইমেইল" : "Login User ID / Email"}
                      </label>
                      <input
                        type="text"
                        placeholder={tenantForm.slug ? `${tenantForm.slug}@nexora.pos` : "e.g. royal-biryani@nexora.pos"}
                        value={tenantForm.loginUserId}
                        onChange={(e) => setTenantForm((f) => ({ ...f, loginUserId: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 dark:text-navy-200 mb-1">
                        {isBn ? "লগইন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)" : "Login Password (min 8 chars)"}
                      </label>
                      <input
                        type="text"
                        placeholder="NX-4821-AB"
                        value={tenantForm.loginPassword}
                        onChange={(e) => setTenantForm((f) => ({ ...f, loginPassword: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "ব্যবসার ধরন" : "Business Type"}
                    </label>
                    <select
                      value={tenantForm.industryMode}
                      onChange={(e) =>
                        setTenantForm((f) => ({ ...f, industryMode: e.target.value as BusinessMode }))
                      }
                      className={inputCls}
                    >
                      <option value="RESTAURANT">Restaurant</option>
                      <option value="CAFE">Coffee Shop / Café</option>
                      <option value="BAKERY">Bakery</option>
                      <option value="SUPERMARKET">Super Shop</option>
                      <option value="RETAIL">Retail Store</option>
                      <option value="HOTEL">Hotel</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "প্যাকেজ" : "Plan"}
                    </label>
                    <select
                      value={tenantForm.planId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        const p = plans.find((x) => x.id === pid);
                        setTenantForm((f) => ({
                          ...f,
                          planId: pid,
                          monthlyFee: p ? String(p.monthlyFee) : f.monthlyFee,
                        }));
                      }}
                      className={inputCls}
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (৳{p.monthlyFee}/mo)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "মাসিক ভাড়া (৳)" : "Monthly Rent (৳)"}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={tenantForm.monthlyFee}
                      onChange={(e) => setTenantForm((f) => ({ ...f, monthlyFee: e.target.value }))}
                      className={inputCls}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "স্ট্যাটাস" : "Status"}
                    </label>
                    <select
                      value={tenantForm.status}
                      onChange={(e) =>
                        setTenantForm((f) => ({ ...f, status: e.target.value as TenantStatus }))
                      }
                      className={inputCls}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="TRIAL">TRIAL</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "ভাড়ার অবস্থা" : "Rent Status"}
                    </label>
                    <select
                      value={tenantForm.rentStatus}
                      onChange={(e) =>
                        setTenantForm((f) => ({ ...f, rentStatus: e.target.value as RentStatus }))
                      }
                      className={inputCls}
                    >
                      <option value="PAID">PAID</option>
                      <option value="DUE">DUE</option>
                      <option value="OVERDUE">OVERDUE</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "শাখা" : "Branches"}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={tenantForm.branches}
                      onChange={(e) => setTenantForm((f) => ({ ...f, branches: e.target.value }))}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "ইউজার" : "Users"}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={tenantForm.users}
                      onChange={(e) => setTenantForm((f) => ({ ...f, users: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    {isBn ? "পরবর্তী বিলিং তারিখ" : "Next Billing Date"}
                  </label>
                  <input
                    type="date"
                    value={tenantForm.nextBillingDate}
                    onChange={(e) => setTenantForm((f) => ({ ...f, nextBillingDate: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                {/* Module Permissions */}
                <div className="pt-1">
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-2">
                    {isBn ? "সক্রিয় মডিউল সমূহ" : "Enabled Modules"}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["pos", "POS"],
                        ["kds", "KDS / BDS"],
                        ["tables", "Tables"],
                        ["orders", "Orders"],
                        ["products", "Products"],
                        ["inventory", "Inventory"],
                        ["customers", "Customers"],
                        ["employees", "Employees"],
                        ["accounting", "Accounting"],
                        ["reports", "Reports"],
                        ["aiAdvisor", "AI Advisor"],
                        ["settings", "Settings"],
                      ] as const
                    ).map(([key, label]) => {
                      const isOn = (tenantForm.modules as Record<string, boolean | undefined>)[key] !== false;
                      return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setTenantForm((f) => ({
                            ...f,
                            modules: { ...f.modules, [key]: !isOn },
                          }))
                        }
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                          isOn
                            ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                            : "bg-gray-100 dark:bg-navy-900 border-gray-200 dark:border-navy-700 text-gray-400"
                        )}
                      >
                        {isOn ? "✓ " : ""}
                        {label}
                      </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-navy-700">
                  <button
                    type="button"
                    onClick={() => setTenantModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300"
                  >
                    {isBn ? "বাতিল" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow-md"
                  >
                    {editingTenant
                      ? isBn
                        ? "পরিবর্তন সেভ করুন"
                        : "Save Changes"
                      : isBn
                      ? "ব্যবসা চালু করুন"
                      : "Provision Business"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* MODAL: COLLECT MONTHLY RENT                                         */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {collectTarget && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-2xl border border-gray-100 dark:border-navy-700 w-full max-w-md space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-navy-700">
                <h3 className="font-bold text-base text-navy-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-emerald-500" />
                  {isBn ? "মাসিক ভাড়া গ্রহণ করুন" : "Collect Monthly Rent"}
                </h3>
                <button type="button" onClick={() => setCollectTarget(null)} className="text-gray-400">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-navy-50 dark:bg-navy-900 text-xs space-y-1">
                <p className="font-bold text-navy-900 dark:text-white">{collectTarget.name}</p>
                <p className="text-gray-500">
                  {collectTarget.planName} · ৳{collectTarget.monthlyFee}/mo · Due: {collectTarget.nextBillingDate}
                </p>
              </div>

              <form onSubmit={handleRecordPayment} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "টাকার পরিমাণ (৳)" : "Amount (৳)"}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={collectForm.amount}
                      onChange={(e) => setCollectForm((f) => ({ ...f, amount: e.target.value }))}
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "কত মাসের ভাড়া" : "Months Covered"}
                    </label>
                    <select
                      value={collectForm.monthsCovered}
                      onChange={(e) => {
                        const m = parseInt(e.target.value, 10) || 1;
                        setCollectForm((f) => ({
                          ...f,
                          monthsCovered: e.target.value,
                          amount: String(collectTarget.monthlyFee * m),
                        }));
                      }}
                      className={inputCls}
                    >
                      <option value="1">1 {isBn ? "মাস" : "Month"}</option>
                      <option value="3">3 {isBn ? "মাস" : "Months"}</option>
                      <option value="6">6 {isBn ? "মাস" : "Months"}</option>
                      <option value="12">12 {isBn ? "মাস (১ বছর)" : "Months (1 Year)"}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "পেমেন্ট মাধ্যম" : "Payment Method"}
                    </label>
                    <select
                      value={collectForm.method}
                      onChange={(e) =>
                        setCollectForm((f) => ({
                          ...f,
                          method: e.target.value as RentPaymentRecord["method"],
                        }))
                      }
                      className={inputCls}
                    >
                      <option value="BKASH">bKash</option>
                      <option value="NAGAD">Nagad</option>
                      <option value="ROCKET">Rocket</option>
                      <option value="CASH">Cash</option>
                      <option value="BANK">Bank Transfer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      TrxID / Reference
                    </label>
                    <input
                      type="text"
                      value={collectForm.trxId}
                      onChange={(e) => setCollectForm((f) => ({ ...f, trxId: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    {isBn ? "নোট (ঐচ্ছিক)" : "Note (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={collectForm.note}
                    onChange={(e) => setCollectForm((f) => ({ ...f, note: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCollectTarget(null)}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300"
                  >
                    {isBn ? "বাতিল" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-xs shadow"
                  >
                    {isBn ? "পেমেন্ট নিশ্চিত করুন" : "Confirm Payment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* MODAL: DELETE CONFIRMATION                                          */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-2xl border border-red-500/30 w-full max-w-sm space-y-4">
              <div className="flex items-center gap-3 text-red-500">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="font-bold text-base">
                  {isBn ? "ব্যবসা ডিলিট নিশ্চিত করুন" : "Confirm Delete Business"}
                </h3>
              </div>
              <p className="text-xs text-gray-600 dark:text-navy-200 leading-relaxed">
                {isBn
                  ? `আপনি কি নিশ্চিত যে "${deleteTarget.name}" সম্পূর্ণভাবে ডিলিট করতে চান? এটি আর ফিরিয়ে আনা যাবে না।`
                  : `Are you sure you want to permanently delete "${deleteTarget.name}"? This action cannot be undone.`}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteTenant}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                >
                  {isBn ? "হ্যাঁ, ডিলিট করুন" : "Yes, Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* MODAL: FACTORY RESET (WIPE DATA TO FRESH APP)                       */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {resetTarget && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-2xl border border-purple-500/30 w-full max-w-md space-y-4">
              <div className="flex items-center gap-3 text-purple-600 dark:text-purple-400">
                <RotateCcw className="w-6 h-6" />
                <h3 className="font-bold text-base">
                  {isBn
                    ? "সফটওয়্যার ফ্যাক্টরি রিসেট (নতুন অ্যাপ)"
                    : "Factory Reset Business Data"}
                </h3>
              </div>
              <p className="text-xs text-gray-600 dark:text-navy-200 leading-relaxed">
                {isBn
                  ? `আপনি কি "${resetTarget.name}"-এর সকল সেলস, অর্ডার, ইনভেন্টরি, প্রোডাক্ট, কাস্টমার, সাপ্লায়ার ও অ্যাকাউন্টিং ডেটা মুছে সম্পূর্ণ নতুন (Fresh) অ্যাপ তৈরি করতে চান? মালিকের অ্যাকাউন্ট ও সাবস্ক্রিপশন ঠিক থাকবে।`
                  : `This will wipe ALL sales, orders, inventory, products, customers, suppliers, expenses, and accounting entries for "${resetTarget.name}", turning it into a completely fresh app while keeping the owner login and subscription intact.`}
              </p>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-navy-300 mb-1">
                  {isBn ? 'নিশ্চিত করতে "RESET" লিখুন:' : 'Type "RESET" to confirm:'}
                </label>
                <input
                  type="text"
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                  placeholder="RESET"
                  className="w-full px-3.5 py-2 rounded-xl bg-gray-50 dark:bg-navy-900 border border-gray-200 dark:border-navy-700 text-sm font-mono uppercase"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(null);
                    setResetConfirmText("");
                  }}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={
                    isResetting || resetConfirmText.trim().toUpperCase() !== "RESET"
                  }
                  onClick={confirmResetTenant}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {isResetting
                    ? isBn
                      ? "রিসেট হচ্ছে..."
                      : "Resetting..."
                    : isBn
                    ? "হ্যাঁ, সম্পূর্ণ নতুন করুন"
                    : "Reset to Fresh App"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* MODAL: ADD / EDIT SUBSCRIPTION PLAN                                 */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {planModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-2xl border border-gray-100 dark:border-navy-700 w-full max-w-md space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-navy-700">
                <h3 className="font-bold text-base text-navy-900 dark:text-white">
                  {editingPlan
                    ? isBn
                      ? `প্যাকেজ এডিট: ${editingPlan.name}`
                      : `Edit Plan: ${editingPlan.name}`
                    : isBn
                    ? "নতুন প্যাকেজ তৈরি করুন"
                    : "Create Rental Plan"}
                </h3>
                <button type="button" onClick={() => setPlanModalOpen(false)} className="text-gray-400">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSavePlan} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    {isBn ? "প্যাকেজের নাম" : "Plan Name"}
                  </label>
                  <input
                    type="text"
                    value={planForm.name}
                    onChange={(e) => setPlanForm((f) => ({ ...f, name: e.target.value }))}
                    className={inputCls}
                    required
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "মাসিক ভাড়া (৳)" : "Fee (৳/mo)"}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={planForm.monthlyFee}
                      onChange={(e) => setPlanForm((f) => ({ ...f, monthlyFee: e.target.value }))}
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "সর্বোচ্চ শাখা" : "Max Outlets"}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={planForm.maxBranches}
                      onChange={(e) => setPlanForm((f) => ({ ...f, maxBranches: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                      {isBn ? "সর্বোচ্চ ইউজার" : "Max Users"}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={planForm.maxUsers}
                      onChange={(e) => setPlanForm((f) => ({ ...f, maxUsers: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    {isBn ? "সুবিধাসমূহ (কমা দিয়ে আলাদা করুন)" : "Features (comma separated)"}
                  </label>
                  <textarea
                    rows={3}
                    value={planForm.featuresText}
                    onChange={(e) => setPlanForm((f) => ({ ...f, featuresText: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPlanModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300"
                  >
                    {isBn ? "বাতিল" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow"
                  >
                    {isBn ? "সেভ করুন" : "Save Plan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: Client Login Credentials (User ID & Password) */}
        {credentialsTarget && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-navy-800 rounded-2xl max-w-md w-full p-6 space-y-4 border border-gray-100 dark:border-navy-700 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-navy-700">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-navy-900 dark:text-white">
                      {isBn ? "ক্লায়েন্ট লগইন এক্সেস" : "Client Login Credentials"}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-navy-300">
                      {credentialsTarget.name} ({credentialsTarget.planName})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCredentialsTarget(null)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-navy-700 text-gray-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                {/* Login URL */}
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-navy-900 border border-gray-200 dark:border-navy-700">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-navy-400 uppercase">
                      {isBn ? "লগইন লিংক" : "Login URL"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"}/login`;
                        navigator.clipboard.writeText(url);
                        toast.success(isBn ? "লগইন লিংক কপি হয়েছে" : "Login URL copied");
                      }}
                      className="text-[11px] font-bold text-gold-500 hover:underline flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> {isBn ? "কপি" : "Copy"}
                    </button>
                  </div>
                  <p className="text-xs font-mono text-navy-900 dark:text-white break-all">
                    {typeof window !== "undefined" ? `${window.location.origin}/login` : "http://localhost:3000/login"}
                  </p>
                </div>

                {/* User ID */}
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-navy-900 border border-gray-200 dark:border-navy-700">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-navy-400 uppercase">
                      {isBn ? "ইউজার আইডি / ইমেইল" : "User ID / Email"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          credentialsTarget.loginUserId || credentialsTarget.ownerEmail
                        );
                        toast.success(isBn ? "ইউজার আইডি কপি হয়েছে" : "User ID copied");
                      }}
                      className="text-[11px] font-bold text-gold-500 hover:underline flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> {isBn ? "কপি" : "Copy"}
                    </button>
                  </div>
                  <p className="text-sm font-mono font-bold text-navy-900 dark:text-white">
                    {credentialsTarget.loginUserId || credentialsTarget.ownerEmail}
                  </p>
                </div>

                {/* Password */}
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-navy-900 border border-gray-200 dark:border-navy-700">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-navy-400 uppercase">
                      {isBn ? "পাসওয়ার্ড" : "Password"}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShowCredPassword((v) => !v)}
                        className="text-[11px] font-bold text-gray-500 hover:text-navy-900 dark:hover:text-white flex items-center gap-1"
                      >
                        {showCredPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {showCredPassword ? (isBn ? "লুকান" : "Hide") : (isBn ? "দেখুন" : "Show")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(credentialsTarget.loginPassword || "");
                          toast.success(isBn ? "পাসওয়ার্ড কপি হয়েছে" : "Password copied");
                        }}
                        className="text-[11px] font-bold text-gold-500 hover:underline flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" /> {isBn ? "কপি" : "Copy"}
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {showCredPassword ? credentialsTarget.loginPassword : "••••••••••"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const newPwd = generateClientPassword();
                    const updated = { ...credentialsTarget, loginPassword: newPwd };
                    updateTenants((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
                    setCredentialsTarget(updated);
                    toast.success(isBn ? "নতুন পাসওয়ার্ড তৈরি হয়েছে" : "New password generated");
                  }}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300 hover:bg-gray-100 dark:hover:bg-navy-700 flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {isBn ? "পাসওয়ার্ড রিসেট" : "Reset Password"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
                    const payload = {
                      type: "tenant",
                      record: credentialsTarget,
                      storeData: exportStoreSnapshot(),
                    };
                    const token = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
                    const loginUrl = `${origin}/login?provision=${encodeURIComponent(token)}`;
                    const uid = credentialsTarget.loginUserId || credentialsTarget.ownerEmail;
                    const pwd = credentialsTarget.loginPassword || "";
                    const text = `NEXORA POS Access (${credentialsTarget.name})\nLogin URL: ${loginUrl}\nUser ID: ${uid}\nPassword: ${pwd}\nPlan: ${credentialsTarget.planName}`;
                    navigator.clipboard.writeText(text);
                    toast.success(isBn ? "সম্পূর্ণ লগইন তথ্য ও লিংক কপি হয়েছে!" : "Full credentials & sync link copied!");
                  }}
                  className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {isBn ? "সব তথ্য কপি করুন" : "Copy All Details"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

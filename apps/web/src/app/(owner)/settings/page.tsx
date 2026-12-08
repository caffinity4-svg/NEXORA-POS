"use client";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  Building2,
  Store,
  Printer,
  CreditCard,
  Users,
  ShieldCheck,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  MapPin,
  Phone,
  FileText,
  DollarSign,
  Globe,
  Sliders,
  RotateCcw,
  AlertTriangle,
  X,
  Usb,
  Banknote,
  Settings2,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import {
  STORAGE_KEYS,
  isAppFactoryReset,
  loadCollection,
  saveCollection,
  performFullFactoryReset,
  getBusinessProfile,
  saveBusinessProfile,
} from "@/lib/local-store";
import {
  getCashDrawerConfig,
  saveCashDrawerConfig,
  kickCashDrawer,
  pairSerialCashDrawer,
  isWebSerialSupported,
  hasPairedSerialPort,
  getDrawerKickLogs,
  DEFAULT_CASH_DRAWER_CONFIG,
  type CashDrawerConfig,
  type DrawerKickLog,
} from "@/lib/cash-drawer";
import { useAuthStore } from "@/stores/auth-store";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface TenantData {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone?: string;
  address?: string;
  industryMode: string;
  currency: string;
  currencySymbol: string;
  language: string;
  timezone: string;
  taxNumber?: string;
  status: string;
  subscription?: { plan?: { name: string; maxBranches: number; maxUsers: number } };
  _count?: { branches: number; users: number; products: number };
}

interface BranchData {
  id: string;
  name: string;
  type: "MAIN" | "BRANCH" | "KIOSK" | "WAREHOUSE";
  address?: string;
  phone?: string;
  isDefault: boolean;
  isActive: boolean;
}

const DEMO_TENANT: TenantData = {
  id: "tenant-nexora-corp",
  name: "Nexora Royal Hospitality & Retail",
  slug: "nexora-royal",
  email: "executive@nexorapos.com",
  phone: "+880 1711-892011",
  address: "House 42, Road 11, Block D, Banani, Dhaka-1213",
  industryMode: "RESTAURANT",
  currency: "BDT",
  currencySymbol: "৳",
  language: "en",
  timezone: "Asia/Dhaka",
  taxNumber: "BIN-992014810-0021",
  status: "ACTIVE",
  subscription: {
    plan: {
      name: "Enterprise Pro",
      maxBranches: 10,
      maxUsers: 50,
    },
  },
  _count: {
    branches: 4,
    users: 28,
    products: 450,
  },
};

const DEMO_BRANCHES: BranchData[] = [
  {
    id: "br-01",
    name: "Banani Flagship Lounge",
    type: "MAIN",
    address: "Road 11, Banani, Dhaka",
    phone: "+880 1711-892011",
    isDefault: true,
    isActive: true,
  },
  {
    id: "br-02",
    name: "Gulshan-2 Executive Club",
    type: "BRANCH",
    address: "Avenue 4, Gulshan-2, Dhaka",
    phone: "+880 1712-443322",
    isDefault: false,
    isActive: true,
  },
  {
    id: "br-03",
    name: "Dhanmondi Lakeside Café",
    type: "BRANCH",
    address: "Road 27 (Old), Dhanmondi, Dhaka",
    phone: "+880 1713-998877",
    isDefault: false,
    isActive: true,
  },
  {
    id: "br-04",
    name: "Uttara Central Warehouse",
    type: "WAREHOUSE",
    address: "Sector 3, Uttara, Dhaka",
    phone: "+880 1714-223344",
    isDefault: false,
    isActive: true,
  },
];

const INDUSTRIES = [
  { id: "RESTAURANT", label: "Fine Dining & Restaurant", desc: "Table layout, KDS kitchen display, course pacing" },
  { id: "CAFE", label: "Artisan Café & Bakery", desc: "Barista screen, modifier notes, takeaway tags" },
  { id: "SUPERMARKET", label: "Grocery & Supermarket", desc: "High-speed barcode checkout, weight scale support" },
  { id: "RETAIL", label: "Fashion & Electronics Retail", desc: "SKU variations, inventory warranty, serial numbers" },
  { id: "HOTEL", label: "Boutique Hotel & Resorts", desc: "Room folio billing, banquet management" },
  { id: "GENERAL", label: "Universal Multi-Store", desc: "Standard retail & counter checkout" },
];

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const language = useAuthStore((s) => s.language);
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const t = useTranslations(language);

  const [activeTab, setActiveTab] = useState<"general" | "branches" | "thermal" | "gateways" | "management">("general");

  const [form, setForm] = useState({
    name: DEMO_TENANT.name,
    phone: DEMO_TENANT.phone || "",
    address: DEMO_TENANT.address || "",
    industryMode: DEMO_TENANT.industryMode,
    currency: DEMO_TENANT.currency,
    currencySymbol: DEMO_TENANT.currencySymbol,
    language: DEMO_TENANT.language,
    taxNumber: DEMO_TENANT.taxNumber || "",
    timezone: DEMO_TENANT.timezone,
  });

  const [branches, setBranches] = useState<BranchData[]>(DEMO_BRANCHES);

  const [branchForm, setBranchForm] = useState({
    name: "",
    type: "BRANCH" as "MAIN" | "BRANCH" | "KIOSK" | "WAREHOUSE",
    address: "",
    phone: "",
  });

  // Thermal Receipt Customizer State
  const [thermalConfig, setThermalConfig] = useState({
    paperWidth: "80mm" as "58mm" | "80mm",
    headerSlogan: "Crafting Exquisite Culinary Experiences",
    footerPolicy: "Items can be exchanged within 7 days with valid receipt. Thank you for dining with us!",
    showVatReg: true,
    showQrCode: true,
    autoPrintOnPaid: true,
  });

  // Payment Gateways Config State
  const [gateways, setGateways] = useState({
    bkashMerchant: { enabled: true, merchantNumber: "01711892011", mode: "DIRECT_QR" },
    nagadSheba: { enabled: true, merchantNumber: "01811445566", mode: "IN_APP_PUSH" },
    sslCommerz: { enabled: true, storeId: "nexoraroyal_live", isLive: true },
    cashDrawerAutocut: true,
  });

  // Cash Drawer Hardware & Auto-Kick State
  const [drawerConfig, setDrawerConfig] = useState<CashDrawerConfig>(DEFAULT_CASH_DRAWER_CONFIG);
  const [drawerLogs, setDrawerLogs] = useState<DrawerKickLog[]>([]);
  const [serialPaired, setSerialPaired] = useState(false);

  // POS & Management Rules State
  const [posPrefs, setPosPrefs] = useState({
    defaultTaxRate: "5",
    serviceChargePercent: "0",
    requireOpenShift: true,
    requireTableForDineIn: true,
    allowCashierDiscount: true,
    maxDiscountPercent: "25",
    lowStockThreshold: "15",
    autoDeductInventory: true,
  });

  // Load persisted hardware, gateway, branch & management settings
  useEffect(() => {
    setDrawerConfig(getCashDrawerConfig());
    setDrawerLogs(getDrawerKickLogs());
    setSerialPaired(hasPairedSerialPort());
    try {
      const savedThermal = localStorage.getItem(STORAGE_KEYS.THERMAL_CONFIG);
      if (savedThermal) setThermalConfig((p) => ({ ...p, ...JSON.parse(savedThermal) }));
      const savedGateways = localStorage.getItem(STORAGE_KEYS.GATEWAY_CONFIG);
      if (savedGateways) setGateways((p) => ({ ...p, ...JSON.parse(savedGateways) }));
      const savedPrefs = localStorage.getItem(STORAGE_KEYS.POS_PREFS);
      if (savedPrefs) setPosPrefs((p) => ({ ...p, ...JSON.parse(savedPrefs) }));
      const reset = isAppFactoryReset();
      setBranches(loadCollection<BranchData>(STORAGE_KEYS.BRANCHES, reset ? [DEMO_BRANCHES[0]] : DEMO_BRANCHES));
    } catch {}
    const onLog = () => setDrawerLogs(getDrawerKickLogs());
    window.addEventListener("nexora-drawer-logged", onLog);
    return () => window.removeEventListener("nexora-drawer-logged", onLog);
  }, []);

  // Factory Reset State
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmInput, setResetConfirmInput] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  const handleFactoryReset = async () => {
    if (resetConfirmInput.trim().toUpperCase() !== "RESET") return;
    setIsResetting(true);
    const tenantId = tenantRes?.id || DEMO_TENANT.id;
    try {
      await api.post(`/api/v1/subscriptions/admin/tenants/${tenantId}/reset`);
    } catch {}
    performFullFactoryReset();
    setIsResetting(false);
    setShowResetModal(false);
    setResetConfirmInput("");
    toast.success("সফটওয়্যার ফ্যাক্টরি রিসেট সম্পন্ন হয়েছে! সমস্ত পুরোনো সেলস মুছে সম্পূর্ণ নতুন করা হয়েছে।");
    setTimeout(() => {
      window.location.href = "/dashboard";
    }, 800);
  };

  const { data: tenantRes } = useQuery({
    queryKey: ["tenant-current"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: TenantData }>("/api/v1/tenants/current");
      return data.data;
    },
    retry: false,
  });

  const { data: apiBranches } = useQuery({
    queryKey: ["branches"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: BranchData[] }>("/api/v1/branches");
      return data.data;
    },
    retry: false,
  });

  useEffect(() => {
    const savedProfile = getBusinessProfile();
    if (savedProfile) {
      setForm((prev) => ({
        ...prev,
        name: savedProfile.name || prev.name,
        phone: savedProfile.phone ?? prev.phone,
        address: savedProfile.address ?? prev.address,
        industryMode: (savedProfile.industryMode as typeof prev.industryMode) || prev.industryMode,
        currency: savedProfile.currency || prev.currency,
        currencySymbol: savedProfile.currencySymbol || prev.currencySymbol,
        language: savedProfile.language || prev.language,
        taxNumber: savedProfile.taxNumber ?? prev.taxNumber,
        timezone: savedProfile.timezone || prev.timezone,
      }));
      return;
    }
    if (tenantRes) {
      setForm({
        name: tenantRes.name ?? DEMO_TENANT.name,
        phone: tenantRes.phone ?? DEMO_TENANT.phone ?? "",
        address: tenantRes.address ?? DEMO_TENANT.address ?? "",
        industryMode: tenantRes.industryMode ?? DEMO_TENANT.industryMode,
        currency: tenantRes.currency ?? DEMO_TENANT.currency,
        currencySymbol: tenantRes.currencySymbol ?? DEMO_TENANT.currencySymbol,
        language: tenantRes.language ?? DEMO_TENANT.language,
        taxNumber: tenantRes.taxNumber ?? DEMO_TENANT.taxNumber ?? "",
        timezone: tenantRes.timezone ?? DEMO_TENANT.timezone,
      });
    }
  }, [tenantRes]);

  useEffect(() => {
    if (apiBranches && apiBranches.length > 0) {
      setBranches(apiBranches);
    }
  }, [apiBranches]);

  const updateTenantMutation = useMutation({
    mutationFn: async (payload: typeof form) => {
      const { data } = await api.patch("/api/v1/tenants/current", {
        ...payload,
        phone: payload.phone || undefined,
        address: payload.address || undefined,
        taxNumber: payload.taxNumber || undefined,
      });
      return data;
    },
    onSuccess: () => {
      saveBusinessProfile(form);
      setLanguage(form.language as "en" | "bn");
      toast.success("Business profile successfully saved to cloud!");
      queryClient.invalidateQueries({ queryKey: ["tenant-current"] });
    },
    onError: () => {
      // In offline/demo mode, still commit locally
      saveBusinessProfile(form);
      setLanguage(form.language as "en" | "bn");
      toast.success("Business settings updated locally (Active)");
    },
  });

  const createBranchMutation = useMutation({
    mutationFn: async (payload: typeof branchForm) => {
      const { data } = await api.post("/api/v1/branches", {
        ...payload,
        address: payload.address || undefined,
        phone: payload.phone || undefined,
      });
      return data;
    },
    onSuccess: () => {
      toast.success("Branch added successfully");
      setBranchForm({ name: "", type: "BRANCH", address: "", phone: "" });
      queryClient.invalidateQueries({ queryKey: ["branches"] });
    },
    onError: () => {
      const newBr: BranchData = {
        id: `br-${Date.now()}`,
        name: branchForm.name,
        type: branchForm.type,
        address: branchForm.address,
        phone: branchForm.phone,
        isDefault: false,
        isActive: true,
      };
      setBranches((prev) => {
        const next = [...prev, newBr];
        saveCollection(STORAGE_KEYS.BRANCHES, next);
        return next;
      });
      setBranchForm({ name: "", type: "BRANCH", address: "", phone: "" });
      toast.success(`Branch "${newBr.name}" registered`);
    },
  });

  const handleMakeDefaultBranch = (branchId: string) => {
    setBranches((prev) =>
      prev.map((b) => ({
        ...b,
        isDefault: b.id === branchId,
      }))
    );
    toast.success("Default primary branch updated");
  };

  const handleRemoveBranch = (branchId: string) => {
    setBranches((prev) => prev.filter((b) => b.id !== branchId));
    toast.success("Branch removed from directory");
  };

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm text-navy-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm transition-all";

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-navy-900 dark:text-white flex items-center gap-3">
            <span className="p-2 rounded-xl bg-gold-500/10 text-gold-500 border border-gold-500/20">
              <Sliders className="w-6 h-6" />
            </span>
            {t.settings.title} & Governance
          </h1>
          <p className="text-sm text-gray-500 dark:text-navy-300 mt-1">
            Universal tenant configuration, multi-branch outlets, thermal receipt formats & POS gateways
          </p>
        </div>

        {/* Quick Shortcut Buttons */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/settings/team"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-navy-800 border border-gray-200 dark:border-navy-700 text-xs font-bold text-navy-900 dark:text-white hover:bg-gold-500 hover:text-navy-950 transition-all shadow-sm"
          >
            <Users className="w-4 h-4 text-gold-500" />
            Team & Roles
          </Link>
          <Link
            href="/settings/billing"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-navy-800 border border-gray-200 dark:border-navy-700 text-xs font-bold text-navy-900 dark:text-white hover:bg-gold-500 hover:text-navy-950 transition-all shadow-sm"
          >
            <CreditCard className="w-4 h-4 text-emerald-500" />
            Plan & Billing
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 dark:border-navy-700 pb-3">
        <button
          onClick={() => setActiveTab("general")}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all",
            activeTab === "general"
              ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950 shadow-md"
              : "bg-white dark:bg-navy-800 text-gray-600 dark:text-navy-300 border border-gray-200 dark:border-navy-700 hover:border-gold-500/50"
          )}
        >
          <Building2 className="w-4 h-4" />
          General & Branding
        </button>

        <button
          onClick={() => setActiveTab("branches")}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all",
            activeTab === "branches"
              ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950 shadow-md"
              : "bg-white dark:bg-navy-800 text-gray-600 dark:text-navy-300 border border-gray-200 dark:border-navy-700 hover:border-gold-500/50"
          )}
        >
          <Store className="w-4 h-4" />
          Outlets & Warehouses
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-gold-500/20 text-gold-500 font-extrabold">
            {branches.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("thermal")}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all",
            activeTab === "thermal"
              ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950 shadow-md"
              : "bg-white dark:bg-navy-800 text-gray-600 dark:text-navy-300 border border-gray-200 dark:border-navy-700 hover:border-gold-500/50"
          )}
        >
          <Printer className="w-4 h-4" />
          Thermal Receipt & POS
        </button>

        <button
          onClick={() => setActiveTab("gateways")}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all",
            activeTab === "gateways"
              ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950 shadow-md"
              : "bg-white dark:bg-navy-800 text-gray-600 dark:text-navy-300 border border-gray-200 dark:border-navy-700 hover:border-gold-500/50"
          )}
        >
          <CreditCard className="w-4 h-4" />
          MFS & Payment Gateways
        </button>

        <button
          onClick={() => setActiveTab("management")}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all",
            activeTab === "management"
              ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950 shadow-md"
              : "bg-white dark:bg-navy-800 text-gray-600 dark:text-navy-300 border border-gray-200 dark:border-navy-700 hover:border-gold-500/50"
          )}
        >
          <Settings2 className="w-4 h-4" />
          POS & Management Rules
        </button>
      </div>

      {/* TAB 1: General Business Profile */}
      {activeTab === "general" && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-gray-100 dark:border-navy-700">
              <div>
                <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-gold-500" />
                  Enterprise Business Identity
                </h2>
                <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
                  Appears on tax invoices, thermal chits, and legal compliance filings
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-gold-500/10 text-gold-600 border border-gold-500/30">
                  Plan: {DEMO_TENANT.subscription?.plan?.name}
                </span>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">
                  {DEMO_TENANT.status}
                </span>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateTenantMutation.mutate(form);
              }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-gold-500" />
                    {t.settings.businessName}
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className={inputCls}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-gold-500" />
                    Tax / VAT BIN Number (NBR)
                  </label>
                  <input
                    type="text"
                    value={form.taxNumber}
                    onChange={(e) => setForm((f) => ({ ...f, taxNumber: e.target.value }))}
                    className={inputCls}
                    placeholder="e.g. BIN-001234567-0101"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-gold-500" />
                    Corporate Helpline
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    className={inputCls}
                    placeholder="+880 1711..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-gold-500" />
                    Base Currency
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={form.currency}
                      onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                      className={inputCls}
                      placeholder="BDT"
                    />
                    <input
                      type="text"
                      value={form.currencySymbol}
                      onChange={(e) => setForm((f) => ({ ...f, currencySymbol: e.target.value }))}
                      className={inputCls}
                      placeholder="৳"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-gold-500" />
                    Default Display Language
                  </label>
                  <select
                    value={form.language}
                    onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="en">English (Universal)</option>
                    <option value="bn">বাংলা (Bengali)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5">
                    Timezone & Fiscal Ledger
                  </label>
                  <input
                    type="text"
                    value={form.timezone}
                    onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                <div className="md:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-gold-500" />
                    Registered Head Office Address
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                    className={inputCls}
                    placeholder="Headquarters address"
                  />
                </div>
              </div>

              {/* Industry Mode Selector */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-2">
                  Operating Industry Profile & Engine Mode
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {INDUSTRIES.map((ind) => {
                    const isSelected = form.industryMode === ind.id;
                    return (
                      <div
                        key={ind.id}
                        onClick={() => setForm((f) => ({ ...f, industryMode: ind.id }))}
                        className={cn(
                          "p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between",
                          isSelected
                            ? "bg-gold-500/10 border-gold-500 ring-2 ring-gold-500/20"
                            : "bg-gray-50/50 dark:bg-navy-900/50 border-gray-200 dark:border-navy-700 hover:border-gray-300"
                        )}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <h4 className="font-bold text-sm text-navy-900 dark:text-white">
                              {ind.label}
                            </h4>
                            {isSelected && <CheckCircle2 className="w-4 h-4 text-gold-500" />}
                          </div>
                          <p className="text-xs text-gray-500 dark:text-navy-400 mt-1">
                            {ind.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <button
                  type="submit"
                  disabled={updateTenantMutation.isPending}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-sm shadow-md transition-all disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {updateTenantMutation.isPending ? "Saving..." : t.settings.saveChanges}
                </button>
              </div>
            </form>

            {/* Danger Zone: Factory Reset */}
            <div className="mt-8 pt-6 border-t border-red-500/20">
              <div className="bg-red-500/5 dark:bg-red-950/20 rounded-2xl p-6 border border-red-500/20 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-red-600 dark:text-red-400 flex items-center gap-2">
                      <RotateCcw className="w-5 h-5 text-red-600 dark:text-red-400" />
                      সফটওয়্যার ফ্যাক্টরি রিসেট (Factory Reset)
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-navy-300 max-w-2xl">
                      সকল ডেমো সেলস, অর্ডার, ক্যাশ হিস্ট্রি ও ইনভেন্টরি মুছে সফটওয়্যারটি সম্পূর্ণ ফ্রেশ ও নতুন খালি অ্যাপে রূপান্তর করুন।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setShowResetModal(true); setResetConfirmInput(""); }}
                    className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 flex-shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" />
                    ফ্যাক্টরি রিসেট করুন
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Outlets & Branches */}
      {activeTab === "branches" && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
                  <Store className="w-5 h-5 text-gold-500" />
                  Multi-Branch & Warehouse Directory
                </h2>
                <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
                  Manage independent physical outlets, cloud kitchens, and central distribution hubs
                </p>
              </div>
              <span className="text-xs font-bold text-navy-700 dark:text-navy-300 px-3 py-1 bg-gray-100 dark:bg-navy-700 rounded-lg">
                Allowed Outlets: {branches.length} / {DEMO_TENANT.subscription?.plan?.maxBranches}
              </span>
            </div>

            {/* Quick Add Branch Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!branchForm.name.trim()) return;
                createBranchMutation.mutate(branchForm);
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-gray-50 dark:bg-navy-900/60 p-4 rounded-xl border border-gray-200 dark:border-navy-700"
            >
              <div className="lg:col-span-2">
                <input
                  type="text"
                  placeholder="Branch Name (e.g. Uttara Express Outlet)"
                  value={branchForm.name}
                  onChange={(e) => setBranchForm((b) => ({ ...b, name: e.target.value }))}
                  className={inputCls}
                  required
                />
              </div>

              <div>
                <select
                  value={branchForm.type}
                  onChange={(e) =>
                    setBranchForm((b) => ({ ...b, type: e.target.value as typeof branchForm.type }))
                  }
                  className={inputCls}
                >
                  <option value="BRANCH">Standard Branch</option>
                  <option value="MAIN">Primary Flagship</option>
                  <option value="KIOSK">Express Kiosk</option>
                  <option value="WAREHOUSE">Central Warehouse</option>
                </select>
              </div>

              <div>
                <input
                  type="text"
                  placeholder="Phone / Hotline"
                  value={branchForm.phone}
                  onChange={(e) => setBranchForm((b) => ({ ...b, phone: e.target.value }))}
                  className={inputCls}
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={createBranchMutation.isPending}
                  className="w-full h-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-bold transition-all shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  {createBranchMutation.isPending ? "Adding..." : "Add Outlet"}
                </button>
              </div>

              <div className="sm:col-span-2 lg:col-span-5">
                <input
                  type="text"
                  placeholder="Physical street address & landmark"
                  value={branchForm.address}
                  onChange={(e) => setBranchForm((b) => ({ ...b, address: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </form>

            {/* Branches Card Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {branches.map((b) => (
                <div
                  key={b.id}
                  className={cn(
                    "p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-4",
                    b.isDefault
                      ? "bg-gold-500/5 border-gold-500/40 ring-1 ring-gold-500/20"
                      : "bg-white dark:bg-navy-900/40 border-gray-100 dark:border-navy-700 hover:border-gray-200"
                  )}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-base text-navy-900 dark:text-white">{b.name}</h3>
                        <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded bg-navy-100 dark:bg-navy-700 text-navy-800 dark:text-navy-200">
                          {b.type}
                        </span>
                      </div>
                      {b.isDefault && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gold-500 text-navy-950 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Default
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-xs text-gray-500 dark:text-navy-400">
                      {b.address && (
                        <p className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-gray-400" />
                          {b.address}
                        </p>
                      )}
                      {b.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-gray-400" />
                          {b.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-navy-800">
                    {!b.isDefault ? (
                      <button
                        type="button"
                        onClick={() => handleMakeDefaultBranch(b.id)}
                        className="text-xs font-bold text-gold-600 hover:text-gold-500 transition-colors"
                      >
                        Set as Primary Branch
                      </button>
                    ) : (
                      <span className="text-xs text-gray-400">Primary Outlet</span>
                    )}

                    {!b.isDefault && (
                      <button
                        type="button"
                        onClick={() => handleRemoveBranch(b.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all"
                        title="Remove Branch"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: Thermal Receipt & POS Engine */}
      {activeTab === "thermal" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Settings Panel */}
          <section className="lg:col-span-7 bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
                <Printer className="w-5 h-5 text-gold-500" />
                Thermal Printer Hardware & Layout
              </h2>
              <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
                ESC/POS paper configuration for Sunmi, Epson, Xprinter & Bluetooth desktop rolls
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5">
                  Paper Roll Size
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(["80mm", "58mm"] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setThermalConfig((p) => ({ ...p, paperWidth: size }))}
                      className={cn(
                        "p-3 rounded-xl border text-center font-bold text-sm transition-all",
                        thermalConfig.paperWidth === size
                          ? "bg-navy-900 text-gold-400 dark:bg-gold-500 dark:text-navy-950 border-gold-500"
                          : "bg-gray-50 dark:bg-navy-900 border-gray-200 dark:border-navy-700 text-gray-600 dark:text-navy-300"
                      )}
                    >
                      {size === "80mm" ? "80mm Standard Desktop" : "58mm Mobile Handheld"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5">
                  Header Tagline / Slogan
                </label>
                <input
                  type="text"
                  value={thermalConfig.headerSlogan}
                  onChange={(e) => setThermalConfig((p) => ({ ...p, headerSlogan: e.target.value }))}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5">
                  Footer Return Policy & Thank You Note
                </label>
                <textarea
                  rows={3}
                  value={thermalConfig.footerPolicy}
                  onChange={(e) => setThermalConfig((p) => ({ ...p, footerPolicy: e.target.value }))}
                  className={inputCls}
                />
              </div>

              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 text-xs font-bold text-navy-900 dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={thermalConfig.showVatReg}
                    onChange={(e) =>
                      setThermalConfig((p) => ({ ...p, showVatReg: e.target.checked }))
                    }
                    className="rounded text-gold-500 focus:ring-gold-500 w-4 h-4"
                  />
                  Print NBR Tax / BIN Registration on Receipt
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-navy-900 dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={thermalConfig.showQrCode}
                    onChange={(e) =>
                      setThermalConfig((p) => ({ ...p, showQrCode: e.target.checked }))
                    }
                    className="rounded text-gold-500 focus:ring-gold-500 w-4 h-4"
                  />
                  Print Digital Verification QR Code (NBR Mushak-6.3)
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-navy-900 dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={thermalConfig.autoPrintOnPaid}
                    onChange={(e) =>
                      setThermalConfig((p) => ({ ...p, autoPrintOnPaid: e.target.checked }))
                    }
                    className="rounded text-gold-500 focus:ring-gold-500 w-4 h-4"
                  />
                  Auto-trigger Hardware Print when POS Order Paid
                </label>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.setItem(STORAGE_KEYS.THERMAL_CONFIG, JSON.stringify(thermalConfig));
                      saveCashDrawerConfig(drawerConfig);
                    } catch {}
                    toast.success("Thermal printer & Cash Drawer settings saved!");
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow-md transition-all"
                >
                  Save Hardware & Drawer Settings
                </button>
              </div>
            </div>

            {/* Cash Drawer Hardware & Auto-Open Section */}
            <div className="pt-5 border-t border-gray-100 dark:border-navy-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-navy-900 dark:text-white flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-emerald-500" />
                    Cash Drawer Hardware & Auto-Kick
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-navy-300">
                    পেমেন্ট সম্পন্ন হলে বা বিল প্রিন্ট করলে অটোমেটিক্যালি ক্যাশ ড্রয়ার খুলে যাবে (ESC/POS RJ11 / USB Serial)
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={drawerConfig.enabled}
                    onChange={(e) => {
                      const next = { ...drawerConfig, enabled: e.target.checked };
                      setDrawerConfig(next);
                      saveCashDrawerConfig(next);
                    }}
                    className="rounded text-emerald-500 w-4 h-4"
                  />
                  Auto-Open Enabled
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 dark:text-navy-200 mb-1">
                    Connection Mode
                  </label>
                  <select
                    value={drawerConfig.connectionMode}
                    onChange={(e) => {
                      const next = { ...drawerConfig, connectionMode: e.target.value as CashDrawerConfig["connectionMode"] };
                      setDrawerConfig(next);
                      saveCashDrawerConfig(next);
                    }}
                    className={inputCls}
                  >
                    <option value="PRINTER_RJ11">Thermal Printer RJ11/RJ12 Kick (Standard)</option>
                    <option value="WEB_SERIAL">Direct USB / Serial Port (Chrome/Edge WebSerial)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 dark:text-navy-200 mb-1">
                    RJ11 Kick Pin
                  </label>
                  <select
                    value={drawerConfig.pin}
                    onChange={(e) => {
                      const next = { ...drawerConfig, pin: Number(e.target.value) as 0 | 1 };
                      setDrawerConfig(next);
                      saveCashDrawerConfig(next);
                    }}
                    className={inputCls}
                  >
                    <option value={0}>Pin 2 (Standard Epson / Xprinter / Sunmi)</option>
                    <option value={1}>Pin 5 (Secondary Drawer)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 p-3.5 rounded-xl bg-gray-50 dark:bg-navy-900/70 border border-gray-200 dark:border-navy-700">
                <p className="text-[11px] font-bold uppercase text-gray-500 dark:text-navy-300">
                  When should the Cash Drawer open automatically?
                </p>
                <label className="flex items-center gap-2 text-xs font-semibold text-navy-900 dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={drawerConfig.triggerOnCashPayment}
                    onChange={(e) => {
                      const next = { ...drawerConfig, triggerOnCashPayment: e.target.checked };
                      setDrawerConfig(next);
                      saveCashDrawerConfig(next);
                    }}
                    className="rounded text-gold-500 w-4 h-4"
                  />
                  Auto-open on Cash Payment (নগদ পেমেন্ট হলেই ড্রয়ার খুলবে)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-navy-900 dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={drawerConfig.triggerOnAllPayments}
                    onChange={(e) => {
                      const next = { ...drawerConfig, triggerOnAllPayments: e.target.checked };
                      setDrawerConfig(next);
                      saveCashDrawerConfig(next);
                    }}
                    className="rounded text-gold-500 w-4 h-4"
                  />
                  Auto-open on ALL Payments (Card, bKash, Nagad সহ সব পেমেন্টে)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-navy-900 dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={drawerConfig.triggerOnBillPrint}
                    onChange={(e) => {
                      const next = { ...drawerConfig, triggerOnBillPrint: e.target.checked };
                      setDrawerConfig(next);
                      saveCashDrawerConfig(next);
                    }}
                    className="rounded text-gold-500 w-4 h-4"
                  />
                  Auto-open when Bill / Receipt is Printed (বিল প্রিন্ট করলে ড্রয়ার খুলবে)
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {isWebSerialSupported() && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await pairSerialCashDrawer(drawerConfig.baudRate);
                      if (res.ok) {
                        setSerialPaired(true);
                        toast.success(res.message);
                      } else {
                        toast.error(res.message);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-900 dark:bg-navy-700 text-white text-xs font-bold hover:bg-navy-800 transition-all"
                  >
                    <Usb className="w-3.5 h-3.5 text-gold-400" />
                    {serialPaired ? "USB/Serial Port Paired ✓" : "Pair USB / Serial Printer"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    const res = await kickCashDrawer("MANUAL_TEST");
                    toast.success(
                      res.hardwareSent
                        ? "Hardware ESC/POS pulse sent — Cash Drawer Opened!"
                        : "Cash Drawer Kick triggered (Audio + Audit Logged)"
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-navy-950 text-xs font-extrabold shadow transition-all"
                >
                  <Banknote className="w-3.5 h-3.5" />
                  Test Open Cash Drawer
                </button>
              </div>

              {drawerLogs.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase text-gray-400">
                    Recent Cash Drawer Kick Log
                  </p>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {drawerLogs.slice(0, 5).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-gray-50 dark:bg-navy-900 border border-gray-100 dark:border-navy-700"
                      >
                        <span className="font-mono font-bold text-navy-900 dark:text-white">
                          {log.reason}
                        </span>
                        <span className="text-gray-500 dark:text-navy-300">
                          {log.hardwareSent ? "USB/Serial Sent" : "Printer RJ11"} • {log.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Live Thermal Receipt Preview */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">
              Live {thermalConfig.paperWidth} Thermal Receipt Preview
            </p>
            <div
              className={cn(
                "bg-amber-50/70 dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded-lg p-5 font-mono text-[11px] text-zinc-900 dark:text-zinc-100 shadow-xl",
                thermalConfig.paperWidth === "80mm" ? "w-[300px]" : "w-[240px]"
              )}
            >
              <div className="text-center space-y-1 pb-3 border-b border-dashed border-zinc-400">
                <p className="font-extrabold text-sm uppercase">{form.name}</p>
                <p className="text-[10px] text-zinc-600 dark:text-zinc-400">{form.address}</p>
                <p className="text-[10px]">{form.phone}</p>
                {thermalConfig.showVatReg && form.taxNumber && (
                  <p className="text-[10px] font-bold">BIN: {form.taxNumber}</p>
                )}
                <p className="italic text-[10px] pt-1 text-zinc-600 dark:text-zinc-400">
                  &ldquo;{thermalConfig.headerSlogan}&rdquo;
                </p>
              </div>

              <div className="py-2.5 border-b border-dashed border-zinc-400 space-y-1 text-[10px]">
                <div className="flex justify-between">
                  <span>INV: #NX-882910</span>
                  <span>{new Date().toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Table: T-04 (Main Hall)</span>
                  <span>Cashier: Tanvir</span>
                </div>
              </div>

              <div className="py-2.5 border-b border-dashed border-zinc-400 space-y-1.5">
                <div className="flex justify-between font-bold text-[10px]">
                  <span>ITEM</span>
                  <span>QTY</span>
                  <span>TOTAL</span>
                </div>
                <div className="flex justify-between">
                  <span>Grilled Sirloin 250g</span>
                  <span>1</span>
                  <span>৳1,650.00</span>
                </div>
                <div className="flex justify-between">
                  <span>Spanish Iced Latte</span>
                  <span>2</span>
                  <span>৳760.00</span>
                </div>
                <div className="flex justify-between">
                  <span>Molten Lava Cake</span>
                  <span>1</span>
                  <span>৳480.00</span>
                </div>
              </div>

              <div className="py-2.5 border-b border-dashed border-zinc-400 space-y-1 text-right">
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Subtotal:</span>
                  <span>৳2,890.00</span>
                </div>
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>VAT / SD (10%):</span>
                  <span>৳289.00</span>
                </div>
                <div className="flex justify-between font-extrabold text-xs text-zinc-950 dark:text-white pt-1">
                  <span>NET TOTAL:</span>
                  <span>৳3,179.00</span>
                </div>
                <div className="flex justify-between text-[10px] text-zinc-600 dark:text-zinc-400">
                  <span>Payment (bKash):</span>
                  <span>৳3,179.00</span>
                </div>
              </div>

              <div className="pt-4 text-center space-y-2">
                {thermalConfig.showQrCode && (
                  <div className="w-16 h-16 mx-auto border-2 border-zinc-900 dark:border-zinc-300 flex items-center justify-center p-1 bg-white text-zinc-900 font-bold text-[8px]">
                    [NBR QR]
                  </div>
                )}
                <p className="text-[9px] text-zinc-600 dark:text-zinc-400 leading-tight">
                  {thermalConfig.footerPolicy}
                </p>
                <p className="text-[8px] text-zinc-500 pt-1 font-sans">
                  Powered by NEXORA Enterprise Cloud POS
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MFS & Payment Gateways */}
      {activeTab === "gateways" && (
        <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-gold-500" />
              Integrated Payment Gateways & Cash Hardware
            </h2>
            <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
              Instant mobile financial reconciliation, automated dynamic QR generation & webhook sync
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* bKash */}
            <div className="p-5 rounded-2xl border border-pink-200 dark:border-pink-900/40 bg-pink-50/30 dark:bg-pink-950/20 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-pink-700 dark:text-pink-400">
                  bKash Merchant Direct
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-500 text-white">
                  LIVE
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-navy-300">
                Automated dynamic QR code generation on POS checkout with instant IPN webhook callback.
              </p>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 dark:text-navy-200 mb-1">
                  Merchant Account / Wallet
                </label>
                <input
                  type="text"
                  value={gateways.bkashMerchant.merchantNumber}
                  onChange={(e) =>
                    setGateways((g) => ({
                      ...g,
                      bkashMerchant: { ...g.bkashMerchant, merchantNumber: e.target.value },
                    }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            {/* Nagad */}
            <div className="p-5 rounded-2xl border border-orange-200 dark:border-orange-900/40 bg-orange-50/30 dark:bg-orange-950/20 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-orange-700 dark:text-orange-400">
                  Nagad Sheba Gateway
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500 text-white">
                  ACTIVE
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-navy-300">
                Supports in-app payment push requests and static merchant counter QR settlements.
              </p>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 dark:text-navy-200 mb-1">
                  Sheba Merchant Wallet
                </label>
                <input
                  type="text"
                  value={gateways.nagadSheba.merchantNumber}
                  onChange={(e) =>
                    setGateways((g) => ({
                      ...g,
                      nagadSheba: { ...g.nagadSheba, merchantNumber: e.target.value },
                    }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            {/* SSLCommerz */}
            <div className="p-5 rounded-2xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/30 dark:bg-blue-950/20 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-blue-700 dark:text-blue-400">
                  SSLCommerz Multi-Card
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white">
                  CONNECTED
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-navy-300">
                Visa, Mastercard, Amex, UnionPay & Internet Banking with automated tokenized refunds.
              </p>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 dark:text-navy-200 mb-1">
                  Store ID
                </label>
                <input
                  type="text"
                  value={gateways.sslCommerz.storeId}
                  onChange={(e) =>
                    setGateways((g) => ({
                      ...g,
                      sslCommerz: { ...g.sslCommerz, storeId: e.target.value },
                    }))
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-navy-900 text-white text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-gold-400 flex-shrink-0" />
              <span>
                <strong>Hardware Drawer Pulse:</strong> Auto-send electrical RJ-11/RJ-12 cash drawer trigger on payment completion.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await kickCashDrawer("MANUAL_TEST");
                  toast.success(
                    res.hardwareSent
                      ? "Hardware ESC/POS pulse sent to Cash Drawer!"
                      : "Test kick pulse triggered & logged!"
                  );
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-navy-950 font-bold hover:bg-emerald-400 transition-all text-xs"
              >
                Test Kick Pulse
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem(STORAGE_KEYS.GATEWAY_CONFIG, JSON.stringify(gateways));
                  } catch {}
                  toast.success("Payment gateway settings saved!");
                }}
                className="px-4 py-1.5 rounded-lg bg-gold-500 text-navy-950 font-bold hover:bg-gold-400 transition-all text-xs"
              >
                Save Gateways
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: POS & Management Rules */}
      {activeTab === "management" && (
        <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-navy-700">
            <div>
              <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-gold-500" />
                POS Operational & Management Rules
              </h2>
              <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
                Configure tax/VAT defaults, cashier discount limits, shift enforcement, and kitchen workflow
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.setItem(STORAGE_KEYS.POS_PREFS, JSON.stringify(posPrefs));
                } catch {}
                toast.success("POS & Management rules saved!");
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow-md transition-all"
            >
              <Save className="w-4 h-4" />
              Save Management Rules
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Tax & Pricing */}
            <div className="p-5 rounded-2xl border border-gray-200 dark:border-navy-700 bg-gray-50/50 dark:bg-navy-900/50 space-y-4">
              <h3 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-gold-500" />
                Tax, VAT & Service Charge
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    Default VAT / Tax (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={posPrefs.defaultTaxRate}
                    onChange={(e) => setPosPrefs((p) => ({ ...p, defaultTaxRate: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    Service Charge (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={posPrefs.serviceChargePercent}
                    onChange={(e) => setPosPrefs((p) => ({ ...p, serviceChargePercent: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    Max Cashier Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={posPrefs.maxDiscountPercent}
                    onChange={(e) => setPosPrefs((p) => ({ ...p, maxDiscountPercent: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    Low Stock Alert Threshold
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={posPrefs.lowStockThreshold}
                    onChange={(e) => setPosPrefs((p) => ({ ...p, lowStockThreshold: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            {/* Workflow & Security Controls */}
            <div className="p-5 rounded-2xl border border-gray-200 dark:border-navy-700 bg-gray-50/50 dark:bg-navy-900/50 space-y-3">
              <h3 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Cashier Controls & Kitchen Rules
              </h3>

              <label className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-navy-800 border border-gray-100 dark:border-navy-700 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-navy-900 dark:text-white">Require Open Cash Shift Before Billing</p>
                  <p className="text-[11px] text-gray-500 dark:text-navy-400">Cashier must enter opening cash float before taking orders</p>
                </div>
                <input
                  type="checkbox"
                  checked={posPrefs.requireOpenShift}
                  onChange={(e) => setPosPrefs((p) => ({ ...p, requireOpenShift: e.target.checked }))}
                  className="rounded text-gold-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-navy-800 border border-gray-100 dark:border-navy-700 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-navy-900 dark:text-white">Allow Cashier Manual Discount</p>
                  <p className="text-[11px] text-gray-500 dark:text-navy-400">Permit cashiers to apply discounts up to max limit</p>
                </div>
                <input
                  type="checkbox"
                  checked={posPrefs.allowCashierDiscount}
                  onChange={(e) => setPosPrefs((p) => ({ ...p, allowCashierDiscount: e.target.checked }))}
                  className="rounded text-gold-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-navy-800 border border-gray-100 dark:border-navy-700 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-navy-900 dark:text-white">Require Table Selection for Dine-In</p>
                  <p className="text-[11px] text-gray-500 dark:text-navy-400">Enforce table assignment for restaurant dine-in KOTs</p>
                </div>
                <input
                  type="checkbox"
                  checked={posPrefs.requireTableForDineIn}
                  onChange={(e) => setPosPrefs((p) => ({ ...p, requireTableForDineIn: e.target.checked }))}
                  className="rounded text-gold-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-navy-800 border border-gray-100 dark:border-navy-700 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-navy-900 dark:text-white">Auto-Deduct Stock on Sale</p>
                  <p className="text-[11px] text-gray-500 dark:text-navy-400">Automatically reduce inventory quantities when order is paid</p>
                </div>
                <input
                  type="checkbox"
                  checked={posPrefs.autoDeductInventory}
                  onChange={(e) => setPosPrefs((p) => ({ ...p, autoDeductInventory: e.target.checked }))}
                  className="rounded text-gold-500 w-4 h-4"
                />
              </label>
            </div>
          </div>
        </section>
      )}

      {/* Factory Reset Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-navy-900 border border-red-500/30 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center text-red-600 flex-shrink-0">
                  <AlertTriangle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-navy-900 dark:text-white">ফ্যাক্টরি রিসেট নিশ্চিত করুন</h3>
                  <p className="text-xs text-gray-500 dark:text-navy-300">ডাটা মুছে ফেলার সতর্কবার্তা</p>
                </div>
              </div>
              <button
                onClick={() => setShowResetModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-xs text-red-700 dark:text-red-300 space-y-1.5 leading-relaxed">
              <p className="font-bold">⚠️ এটি অপরিবর্তনযোগ্য (Irreversible)!</p>
              <p>আপনার সমস্ত পূর্বের সেলস রেকর্ড, ট্রানজ্যাকশন, কেওটি (KOT), শিফট হিস্ট্রি ও কাস্টম প্রোডাক্ট মুছে যাবে এবং অ্যাপটি সম্পূর্ণ ফ্রেশ অবস্থায় শুরু হবে।</p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-700 dark:text-navy-200">
                নিশ্চিত করতে নিচে <span className="font-mono text-red-600 font-bold bg-red-50 dark:bg-red-900/40 px-1 py-0.5 rounded">RESET</span> টাইপ করুন:
              </label>
              <input
                type="text"
                placeholder="RESET"
                value={resetConfirmInput}
                onChange={(e) => setResetConfirmInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm font-mono uppercase tracking-wider focus:ring-2 focus:ring-red-500 focus:outline-none dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-navy-700 hover:bg-gray-100 dark:hover:bg-navy-800 text-xs font-bold text-gray-700 dark:text-navy-200"
              >
                বাতিল করুন
              </button>
              <button
                type="button"
                disabled={resetConfirmInput.trim().toUpperCase() !== "RESET" || isResetting}
                onClick={handleFactoryReset}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs shadow-md transition-all flex items-center gap-2"
              >
                <RotateCcw className={cn("w-4 h-4", isResetting && "animate-spin")} />
                {isResetting ? "রিসেট হচ্ছে..." : "হ্যাঁ, সম্পূর্ণ নতুন করুন"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

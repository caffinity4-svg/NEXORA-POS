// Centralized client-side persistence & Factory Reset engine for NEXORA POS
// Ensures all newly created sales, products, customers, employees, and tables persist across page refreshes,
// and ensures Factory Reset permanently wipes demo data until new entries are created.

export const STORAGE_KEYS = {
  FACTORY_RESET: "nexora_factory_reset",
  ORDERS: "nexora_orders",
  PRODUCTS: "nexora_custom_products",
  CATEGORIES: "nexora_categories",
  CUSTOMERS: "nexora_customers",
  EMPLOYEES: "nexora_employees",
  TABLES: "nexora_tables",
  INVENTORY: "nexora_inventory",
  INVENTORY_MOVEMENTS: "nexora_inventory_movements",
  BAZAR_REQUISITIONS: "nexora_bazar_requisitions",
  EXPENSES: "nexora_expenses",
  JOURNALS: "nexora_journals",
  KOT_QUEUE: "nexora_kot_queue",
  BDS_QUEUE: "nexora_bds_queue",
  CASH_SESSION: "nexora_pos_cash_session",
  CLOSED_SESSIONS: "nexora_closed_sessions",
  OPEN_BILLS: "nexora_open_bills",
  SUBSCRIPTION: "nexora_subscription_state",
  BUSINESS_PROFILE: "nexora_business_profile",
  ADMIN_TENANTS: "nexora_admin_tenants",
  ADMIN_PLANS: "nexora_admin_plans",
  ADMIN_PAYMENTS: "nexora_admin_payments",
  TEAM_USERS: "nexora_team_users",
  TEAM_ROLES: "nexora_team_roles",
  BRANCHES: "nexora_branches",
  THERMAL_CONFIG: "nexora_thermal_config",
  GATEWAY_CONFIG: "nexora_gateway_config",
  POS_PREFS: "nexora_pos_prefs",
  CASH_DRAWER: "nexora_cash_drawer_config",
  DRAWER_LOGS: "nexora_drawer_logs",
  SUPER_ADMINS: "nexora_super_admins",
  ACTIVITY_LOGS: "nexora_activity_logs",
} as const;

export interface StoredOrderItem {
  id: string;
  quantity: string;
  unitPrice: string;
  total: string;
  product: { name: string };
}

export interface StoredOrder {
  id: string;
  orderNumber: string;
  type: string;
  tableNumber?: string;
  status: "CONFIRMED" | "PREPARING" | "COMPLETED" | "VOIDED";
  subtotal: string;
  discountAmount: string;
  taxAmount: string;
  total: string;
  paidAmount: string;
  createdAt: string;
  createdAtIso?: string;
  cashierName?: string;
  items: StoredOrderItem[];
  payments: Array<{ id: string; method: string; amount: string; status: string }>;
}

export function isAppFactoryReset(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEYS.FACTORY_RESET) === "true";
  } catch {
    return false;
  }
}

export function performFullFactoryReset(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEYS.FACTORY_RESET, "true");
    localStorage.setItem(STORAGE_KEYS.ORDERS, "[]");
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, "[]");
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, "[]");
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, "[]");
    localStorage.setItem(STORAGE_KEYS.EMPLOYEES, "[]");
    localStorage.setItem(STORAGE_KEYS.TABLES, "[]");
    localStorage.setItem(STORAGE_KEYS.INVENTORY, "[]");
    localStorage.setItem(STORAGE_KEYS.INVENTORY_MOVEMENTS, "[]");
    localStorage.setItem(STORAGE_KEYS.BAZAR_REQUISITIONS, "[]");
    localStorage.setItem(STORAGE_KEYS.EXPENSES, "[]");
    localStorage.setItem(STORAGE_KEYS.JOURNALS, "[]");
    localStorage.setItem(STORAGE_KEYS.KOT_QUEUE, "[]");
    localStorage.setItem(STORAGE_KEYS.BDS_QUEUE, "[]");
    localStorage.setItem(STORAGE_KEYS.CLOSED_SESSIONS, "[]");
    localStorage.setItem(STORAGE_KEYS.OPEN_BILLS, "[]");
    localStorage.setItem(STORAGE_KEYS.ADMIN_PAYMENTS, "[]");
    localStorage.setItem(STORAGE_KEYS.TEAM_USERS, "[]");
    localStorage.setItem(STORAGE_KEYS.DRAWER_LOGS, "[]");
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOGS, "[]");
    localStorage.removeItem(STORAGE_KEYS.TEAM_ROLES);
    localStorage.removeItem(STORAGE_KEYS.CASH_SESSION);
    pushStoreSnapshotToServer();
  } catch {}
}

const SNAPSHOT_KEYS = [
  STORAGE_KEYS.FACTORY_RESET,
  STORAGE_KEYS.ORDERS,
  STORAGE_KEYS.PRODUCTS,
  STORAGE_KEYS.CATEGORIES,
  STORAGE_KEYS.CUSTOMERS,
  STORAGE_KEYS.EMPLOYEES,
  STORAGE_KEYS.TABLES,
  STORAGE_KEYS.INVENTORY,
  STORAGE_KEYS.INVENTORY_MOVEMENTS,
  STORAGE_KEYS.BAZAR_REQUISITIONS,
  STORAGE_KEYS.EXPENSES,
  STORAGE_KEYS.JOURNALS,
  STORAGE_KEYS.KOT_QUEUE,
  STORAGE_KEYS.BDS_QUEUE,
  STORAGE_KEYS.OPEN_BILLS,
  STORAGE_KEYS.BUSINESS_PROFILE,
  STORAGE_KEYS.BRANCHES,
  STORAGE_KEYS.ACTIVITY_LOGS,
];

export function exportStoreSnapshot(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const snapshot: Record<string, string> = {};
  try {
    for (const k of SNAPSHOT_KEYS) {
      const val = localStorage.getItem(k);
      if (val !== null) snapshot[k] = val;
    }
  } catch {}
  return snapshot;
}

export function importStoreSnapshot(snapshot?: Record<string, string> | null): void {
  if (typeof window === "undefined" || !snapshot) return;
  try {
    for (const [k, val] of Object.entries(snapshot)) {
      if (typeof val === "string") {
        localStorage.setItem(k, val);
      }
    }
  } catch {}
}

let _syncTimer: ReturnType<typeof setTimeout> | null = null;

export function pushStoreSnapshotToServer(): void {
  if (typeof window === "undefined") return;
  if (_syncTimer) clearTimeout(_syncTimer);
  _syncTimer = setTimeout(() => {
    try {
      const storeData = exportStoreSnapshot();
      void fetch("/api/sync-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeData }),
      }).catch(() => {});
    } catch {}
  }, 150);
}

export function loadCollection<T>(key: string, demoFallback: T[]): T[] {
  if (typeof window === "undefined") return demoFallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as T[];
      }
    }
    if (isAppFactoryReset()) {
      return [];
    }
  } catch {}
  return demoFallback;
}

export function saveCollection<T>(key: string, items: T[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(key, JSON.stringify(items));
    pushStoreSnapshotToServer();
    return true;
  } catch (err) {
    console.error("Failed to save to localStorage:", key, err);
    return false;
  }
}

export function appendOrderToStore(newOrder: StoredOrder, demoOrdersFallback: StoredOrder[] = []): void {
  if (typeof window === "undefined") return;
  try {
    const existing = loadCollection<StoredOrder>(STORAGE_KEYS.ORDERS, demoOrdersFallback);
    const updated = [newOrder, ...existing.filter((o) => o.id !== newOrder.id)];
    saveCollection(STORAGE_KEYS.ORDERS, updated);
  } catch {}
}

export interface LocalSubscriptionState {
  tenantId: string;
  businessName: string;
  planSlug: "starter" | "pro" | "enterprise";
  planName: string;
  monthlyFee: number;
  status: "ACTIVE" | "EXPIRED" | "SUSPENDED";
  expiresAt: string; // ISO date string
  lastPaymentDate?: string;
  lastPaymentMethod?: string;
  lastTrxId?: string;
}

const DEFAULT_EXPIRY_ISO = () => {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString();
};

export function getSubscriptionState(): LocalSubscriptionState {
  const fallback: LocalSubscriptionState = {
    tenantId: "t-1",
    businessName: "The Artisan Cafe & Lounge",
    planSlug: "pro",
    planName: "Pro Business",
    monthlyFee: 1000,
    status: "ACTIVE",
    expiresAt: DEFAULT_EXPIRY_ISO(),
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SUBSCRIPTION);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalSubscriptionState;
      const isExpired = new Date(parsed.expiresAt).getTime() < Date.now();
      if (parsed.status === "ACTIVE" && isExpired) {
        parsed.status = "EXPIRED";
        localStorage.setItem(STORAGE_KEYS.SUBSCRIPTION, JSON.stringify(parsed));
      }
      return parsed;
    }
  } catch {}
  return fallback;
}

export function saveSubscriptionState(state: LocalSubscriptionState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEYS.SUBSCRIPTION, JSON.stringify(state));
    window.dispatchEvent(new Event("nexora-subscription-updated"));
  } catch {}
}

export function renewSubscriptionOnPayment(
  planSlug: "starter" | "pro" | "enterprise",
  months: number,
  method: string,
  trxId: string
): LocalSubscriptionState {
  const current = getSubscriptionState();
  const planFees: Record<string, { name: string; fee: number }> = {
    starter: { name: "Starter Edition", fee: 500 },
    pro: { name: "Pro Business", fee: 1000 },
    enterprise: { name: "Enterprise Royal", fee: 2500 },
  };
  const planInfo = planFees[planSlug] ?? planFees.pro;
  const now = new Date();
  const currentExp = new Date(current.expiresAt);
  const baseDate = currentExp > now ? currentExp : now;
  const newExp = new Date(baseDate);
  newExp.setDate(newExp.getDate() + 30 * Math.max(1, months));

  const next: LocalSubscriptionState = {
    ...current,
    planSlug,
    planName: planInfo.name,
    monthlyFee: planInfo.fee,
    status: "ACTIVE",
    expiresAt: newExp.toISOString(),
    lastPaymentDate: now.toISOString(),
    lastPaymentMethod: method,
    lastTrxId: trxId,
  };
  saveSubscriptionState(next);
  return next;
}

export interface LocalBusinessProfile {
  name: string;
  phone?: string;
  address?: string;
  industryMode?: string;
  currency?: string;
  currencySymbol?: string;
  language?: string;
  taxNumber?: string;
  timezone?: string;
}

export function getBusinessProfile(): LocalBusinessProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BUSINESS_PROFILE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalBusinessProfile;
    return parsed?.name ? parsed : null;
  } catch {
    return null;
  }
}

export function saveBusinessProfile(profile: LocalBusinessProfile): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEYS.BUSINESS_PROFILE, JSON.stringify(profile));
    window.dispatchEvent(new Event("nexora-business-profile-updated"));
  } catch {}
}

export interface SuperAdminAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: string;
  createdAt: string;
}

export function getDefaultSuperAdmins(): SuperAdminAccount[] {
  return [
    {
      id: "sa-primary",
      name: "NEXORA Master Admin",
      email: (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || "nexorabusinesssystem@gmail.com").toLowerCase(),
      password: process.env.NEXT_PUBLIC_SUPER_ADMIN_PASSWORD || "Nexora@12",
      role: "Primary Super Admin",
      createdAt: "2026-01-01",
    },
  ];
}

export function getSuperAdmins(): SuperAdminAccount[] {
  if (typeof window === "undefined") return getDefaultSuperAdmins();
  try {
    const defaults = getDefaultSuperAdmins();
    const raw = localStorage.getItem(STORAGE_KEYS.SUPER_ADMINS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    const primary = defaults[0];
    // Upgrade legacy default sa-primary or ensure primary owner email is always active
    const upgraded = parsed.map((sa: SuperAdminAccount) =>
      sa.id === "sa-primary" && sa.email?.toLowerCase() === "admin@nexorapos.com"
        ? primary
        : sa
    );
    const hasPrimaryEmail = upgraded.some(
      (sa: SuperAdminAccount) => sa.email?.trim().toLowerCase() === primary.email
    );
    return hasPrimaryEmail ? upgraded : [primary, ...upgraded];
  } catch {
    return getDefaultSuperAdmins();
  }
}

export function saveSuperAdmins(list: SuperAdminAccount[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEYS.SUPER_ADMINS, JSON.stringify(list));
  } catch {}
}

export interface StaffActivityLog {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: "LOGIN" | "POS_SALE" | "KOT_SENT" | "INVENTORY_ADJUSTMENT" | "BAZAR_REQUISITION" | "EXPENSE_LOGGED" | "ORDER_VOID";
  details: string;
  amount?: string | number;
  timestamp: string;
  isoTime: string;
}

export function getStaffActivityLogs(): StaffActivityLog[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVITY_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function logStaffActivity(input: {
  actorName?: string;
  actorEmail?: string;
  actorRole?: string;
  action: StaffActivityLog["action"];
  details: string;
  amount?: string | number;
}): void {
  if (typeof window === "undefined") return;
  try {
    let actorName = input.actorName;
    let actorEmail = input.actorEmail;
    let actorRole = input.actorRole;

    if (!actorName || !actorEmail) {
      const rawSession = localStorage.getItem("nexora_auth_session");
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        const u = parsed?.user;
        if (u) {
          actorName = actorName || u.name || "Store User";
          actorEmail = actorEmail || u.email || "user@nexorapos.com";
          actorRole = actorRole || (Array.isArray(u.roles) && u.roles[0]) || (u.isSuperAdmin ? "SUPER_ADMIN" : "STAFF");
        }
      }
    }

    const entry: StaffActivityLog = {
      id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      actorName: actorName || "Store Owner",
      actorEmail: actorEmail || "owner@nexorapos.com",
      actorRole: actorRole || "OWNER",
      action: input.action,
      details: input.details,
      amount: input.amount,
      timestamp: new Date().toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      isoTime: new Date().toISOString(),
    };

    const existing = getStaffActivityLogs();
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOGS, JSON.stringify([entry, ...existing].slice(0, 150)));
    window.dispatchEvent(new Event("nexora-activity-logged"));
    pushStoreSnapshotToServer();
  } catch {}
}

export function clearStaffActivityLogs(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOGS, "[]");
    window.dispatchEvent(new Event("nexora-activity-logged"));
  } catch {}
}

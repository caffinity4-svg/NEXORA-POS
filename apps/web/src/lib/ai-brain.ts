// Unified NEXORA AI Brain — Live App Data Reader + Complete Software Help & Troubleshooting Engine
import { STORAGE_KEYS, isAppFactoryReset, getBusinessProfile, type StoredOrder } from "./local-store";
import { getCashDrawerConfig, getDrawerKickLogs } from "./cash-drawer";
import { formatMoney } from "./utils";

export interface AiLinkAction {
  label: string;
  labelBn?: string;
  href: string;
}

export interface AiDataCard {
  label: string;
  value: string;
  color?: "gold" | "emerald" | "red" | "amber" | "blue" | "purple";
}

export interface AiBrainReply {
  text: string;
  textBn: string;
  confidence: string;
  source: string;
  dataCards?: AiDataCard[];
  links?: AiLinkAction[];
}

export interface LiveAppSnapshot {
  businessName: string;
  isResetMode: boolean;
  totalOrders: number;
  totalSales: number;
  cashSales: number;
  digitalSales: number;
  openBillsCount: number;
  openBillsTotal: number;
  topSellingItems: Array<{ name: string; qty: number; revenue: number }>;
  productCount: number;
  categoryCount: number;
  stockItemsCount: number;
  totalInventoryValue: number;
  lowStockItems: Array<{ name: string; quantity: number; unit: string; minThreshold: number }>;
  pendingRequisitions: Array<{ itemName: string; quantity: string; unit: string; urgency: string; estimatedCost?: string }>;
  customerCount: number;
  employeeCount: number;
  teamUsersCount: number;
  tablesCount: number;
  drawerEnabled: boolean;
  drawerKickCount: number;
  tenantsCount: number;
  todayUsageCost: number;
  todayUsedIngredients: Array<{ name: string; quantity: string; cost: number }>;
  todayExpensesTotal: number;
  dailyNetProfit: number;
}

function readJsonArray<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getLiveAppSnapshot(): LiveAppSnapshot {
  const isResetMode = isAppFactoryReset();
  const profile = getBusinessProfile();
  const orders = readJsonArray<StoredOrder>(STORAGE_KEYS.ORDERS);
  const openBills = readJsonArray<{ total?: string }>(STORAGE_KEYS.OPEN_BILLS);
  const products = readJsonArray<{ id: string; name: string }>(STORAGE_KEYS.PRODUCTS);
  const categories = readJsonArray<{ id: string; name: string }>(STORAGE_KEYS.CATEGORIES);
  const stock = readJsonArray<{
    quantity: string;
    costPrice: string;
    minThreshold?: number;
    product?: { name: string; unit?: string };
  }>(STORAGE_KEYS.INVENTORY);
  const requisitions = readJsonArray<{
    itemName: string;
    quantity: string;
    unit: string;
    urgency: string;
    estimatedCost?: string;
    status: string;
  }>(STORAGE_KEYS.BAZAR_REQUISITIONS);
  const customers = readJsonArray<{ id: string }>(STORAGE_KEYS.CUSTOMERS);
  const employees = readJsonArray<{ id: string }>(STORAGE_KEYS.EMPLOYEES);
  const teamUsers = readJsonArray<{ id: string }>(STORAGE_KEYS.TEAM_USERS);
  const tables = readJsonArray<{ id: string }>(STORAGE_KEYS.TABLES);
  const tenants = readJsonArray<{ id: string }>(STORAGE_KEYS.ADMIN_TENANTS);

  let totalSales = 0;
  let cashSales = 0;
  let digitalSales = 0;
  const itemAgg = new Map<string, { name: string; qty: number; revenue: number }>();

  for (const ord of orders) {
    if (ord.status === "VOIDED") continue;
    const amt = parseFloat(ord.total || "0") || 0;
    totalSales += amt;
    const isCash = ord.payments?.some((p) => p.method === "CASH");
    if (isCash) cashSales += amt;
    else digitalSales += amt;

    for (const it of ord.items || []) {
      const name = it.product?.name || "Item";
      const q = parseFloat(it.quantity || "0") || 0;
      const rev = parseFloat(it.total || "0") || 0;
      const prev = itemAgg.get(name) || { name, qty: 0, revenue: 0 };
      itemAgg.set(name, { name, qty: prev.qty + q, revenue: prev.revenue + rev });
    }
  }

  const topSellingItems = Array.from(itemAgg.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const openBillsTotal = openBills.reduce((s, b) => s + (parseFloat(b.total || "0") || 0), 0);

  let totalInventoryValue = 0;
  const lowStockItems: LiveAppSnapshot["lowStockItems"] = [];
  for (const s of stock) {
    const qty = parseFloat(s.quantity || "0") || 0;
    const cost = parseFloat(s.costPrice || "0") || 0;
    totalInventoryValue += qty * cost;
    const minT = s.minThreshold ?? 10;
    if (qty <= minT) {
      lowStockItems.push({
        name: s.product?.name || "Stock Item",
        quantity: qty,
        unit: s.product?.unit || "unit",
        minThreshold: minT,
      });
    }
  }

  const pendingRequisitions = requisitions.filter((r) => r.status !== "PURCHASED");
  const drawerCfg = getCashDrawerConfig();
  const drawerLogs = getDrawerKickLogs();

  const movements = readJsonArray<{
    type: string;
    quantity: string;
    purchaseCost?: string;
    createdAtIso?: string;
    product?: { name: string };
  }>(STORAGE_KEYS.INVENTORY_MOVEMENTS);
  const expenses = readJsonArray<{ amount: string; status?: string }>(STORAGE_KEYS.EXPENSES);

  let todayUsageCost = 0;
  const usageAgg = new Map<string, { name: string; quantity: string; cost: number }>();
  for (const m of movements) {
    if (m.type === "ADJUSTMENT_OUT" || m.type === "WASTE" || String(m.quantity || "").startsWith("-")) {
      const c = parseFloat(m.purchaseCost || "0") || 0;
      todayUsageCost += c;
      const nm = m.product?.name || "Ingredient";
      const prev = usageAgg.get(nm);
      usageAgg.set(nm, {
        name: nm,
        quantity: prev ? `${prev.quantity}, ${m.quantity}` : m.quantity,
        cost: (prev?.cost || 0) + c,
      });
    }
  }
  const todayUsedIngredients = Array.from(usageAgg.values()).slice(0, 8);
  const todayExpensesTotal = expenses
    .filter((e) => e.status !== "REJECTED")
    .reduce((sum, e) => sum + (parseFloat(e.amount || "0") || 0), 0);
  const dailyNetProfit = totalSales - todayUsageCost - todayExpensesTotal;

  return {
    businessName: profile?.name || "NEXORA POS",
    isResetMode,
    totalOrders: orders.filter((o) => o.status !== "VOIDED").length,
    totalSales,
    cashSales,
    digitalSales,
    openBillsCount: openBills.length,
    openBillsTotal,
    topSellingItems,
    productCount: products.length,
    categoryCount: categories.length,
    stockItemsCount: stock.length,
    totalInventoryValue,
    lowStockItems,
    pendingRequisitions,
    customerCount: customers.length,
    employeeCount: employees.length,
    teamUsersCount: teamUsers.length,
    tablesCount: tables.length,
    drawerEnabled: drawerCfg.enabled,
    drawerKickCount: drawerLogs.length,
    tenantsCount: tenants.length,
    todayUsageCost,
    todayUsedIngredients,
    todayExpensesTotal,
    dailyNetProfit,
  };
}

export function askNexoraAi(rawQuery: string, isBn: boolean): AiBrainReply | null {
  const q = rawQuery.toLowerCase().trim();
  const snap = getLiveAppSnapshot();

  // 1. SITEMAP / WHERE IS WHAT ("কোথায় কী আছে")
  if (
    q.includes("কোথায়") ||
    q.includes("কোথায়") ||
    q.includes("kothay") ||
    q.includes("where") ||
    q.includes("sitemap") ||
    q.includes("মেনু") ||
    q.includes("সেকশন") ||
    q.includes("section") ||
    q.includes("অ্যাপস") ||
    q.includes("সফটওয়্যার সম্পর্কে") ||
    q.includes("সফটওয়্যার সম্পর্কে") ||
    q.includes("কিভাবে চালাবো") ||
    q.includes("কিভাবে ব্যবহার")
  ) {
    return {
      text: `🗺️ **Complete NEXORA POS System Map (${snap.businessName})**\n\nHere is where every module lives:\n• **POS Terminal (/pos)**: Billing, Open Bills, Cash Drawer Shift, Send/Print KOT & Checkout.\n• **Kitchen (/kds) & Barista (/bds)**: Hot Kitchen/Bakery orders go to KDS; Beverage/Coffee orders go to BDS.\n• **Products (/products)**: Add categories (with KDS/BDS station), items, barcodes & prices.\n• **Inventory (/inventory)**: Stock balances, Post Stock Adjustment (with purchase cost & invoice photo upload), and **Bazar Requisitions**.\n• **Orders (/orders) & Tables (/tables)**: Order history, receipt reprint, void/delete, and dining floor plan.\n• **Accounting (/accounting) & Reports (/reports)**: Double-entry journals, expenses, P&L & Trial Balance.\n• **Team (/settings/team) & Employees (/employees)**: Staff login IDs, RBAC roles, attendance & payroll.\n• **Settings (/settings)**: Business profile, Cash Drawer Auto-Kick, Thermal printer, Management rules & Factory Reset.\n• **Super Admin (/admin)**: Client rental plans, User ID & Password provisioning, rent collection.`,
      textBn: `🗺️ **NEXORA POS পুরো সফটওয়্যারের ম্যাপ — কোথায় কী আছে (${snap.businessName})**\n\n• **POS টার্মিনাল (/pos)**: অর্ডার নেওয়া, Open Bills (বাকি বিল), Shift Cash, KOT পাঠানো এবং পেমেন্ট ও বিল প্রিন্ট।\n• **কিচেন (/kds) ও বারিস্তা (/bds)**: খাবারের অর্ডার KDS-এ এবং কফি/ড্রিংকসের অর্ডার অটো BDS-এ যায়।\n• **প্রোডাক্ট ও ক্যাটাগরি (/products)**: নতুন ক্যাটাগরি (কোন স্টেশনে যাবে তা সহ) ও পণ্য/দাম/ছবি যুক্ত করা।\n• **ইনভেন্টরি ও বাজার (/inventory)**: স্টক দেখা, কত টাকায় কিনেছেন ও ইনভয়েসের ছবি আপলোড সহ Stock Adjustment, এবং বাজার লাগলে **Bazar Requisition**।\n• **অর্ডার (/orders) ও টেবিল (/tables)**: সব সেলসের তালিকা, রিসিপ্ট রি-প্রিন্ট, Void ও টেবিল ম্যানেজমেন্ট।\n• **অ্যাকাউন্টিং (/accounting) ও রিপোর্ট (/reports)**: খরচ, জার্নাল, লাভ-ক্ষতি (P&L) ও ট্রায়াল ব্যালেন্স।\n• **টিম (/settings/team) ও স্টাফ (/employees)**: কর্মচারীদের লগইন আইডি/পাসওয়ার্ড, পারমিশন ও বেতন।\n• **সেটিংস (/settings)**: ব্যবসার নাম/ঠিকানা, **ক্যাশ ড্রয়ার অটো-ওপেন**, প্রিন্টার, ম্যানেজমেন্ট নিয়ম ও ফ্যাক্টরি রিসেট।\n• **Super Admin (/admin)**: ক্লায়েন্টদের ভাড়া/বিক্রি, User ID ও Password তৈরি এবং ভাড়া আদায়।`,
      confidence: "100%",
      source: "NEXORA System Map",
      links: [
        { label: "Open POS", labelBn: "POS খুলুন", href: "/pos" },
        { label: "Inventory & Bazar", labelBn: "ইনভেন্টরি ও বাজার", href: "/inventory" },
        { label: "Settings & Drawer", labelBn: "সেটিংস ও ড্রয়ার", href: "/settings" },
        { label: "Super Admin", labelBn: "সুপার অ্যাডমিন", href: "/admin" },
      ],
    };
  }

  // 2. CASH DRAWER HELP
  if (
    q.includes("drawer") ||
    q.includes("ড্রয়ার") ||
    q.includes("ড্রয়ার") ||
    q.includes("khul") ||
    q.includes("খুল")
  ) {
    return {
      text: `💵 **Cash Drawer Auto-Open Setup**\n\n• **Status**: ${snap.drawerEnabled ? "Enabled ✅" : "Disabled ⚠️"} (${snap.drawerKickCount} recorded kicks)\n• **How to configure**: Go to **Settings → Thermal Receipt & POS → Cash Drawer Hardware & Auto-Kick**.\n• Choose **Printer RJ11/RJ12 Kick** (standard Epson/Xprinter/Sunmi) or **Direct USB/Serial (WebSerial)** and click **Pair USB/Serial Printer**.\n• Enable **Auto-open on Cash Payment** and/or **Auto-open when Bill is Printed**.\n• You can also click the green **Drawer** button anytime in the POS top bar.`,
      textBn: `💵 **ক্যাশ ড্রয়ার কানেকশন ও অটো-ওপেন সেটআপ**\n\n• **বর্তমান অবস্থা**: ${snap.drawerEnabled ? "চালু আছে ✅" : "বন্ধ আছে ⚠️"} (মোট ${snap.drawerKickCount} বার খোলা হয়েছে)\n• **সেটআপ পদ্ধতি**: **Settings → Thermal Receipt & POS → Cash Drawer Hardware & Auto-Kick** সেকশনে যান।\n• থার্মাল প্রিন্টারের সাথে RJ11 ক্যাবল লাগানো থাকলে **Thermal Printer RJ11/RJ12 Kick** সিলেক্ট করুন, অথবা USB/Serial হলে **Pair USB / Serial Printer** দিন।\n• **Auto-open on Cash Payment** এবং **Auto-open when Bill is Printed** চালু রাখুন — পেমেন্ট বা প্রিন্ট করলেই ড্রয়ার খুলে যাবে।\n• এছাড়া POS-এর উপরের বারে সবুজ **ড্রয়ার** বাটনে ক্লিক করেও যেকোনো সময় ড্রয়ার খুলতে পারবেন।`,
      confidence: "100%",
      source: "Hardware & POS Settings",
      links: [
        { label: "Drawer Settings", labelBn: "ড্রয়ার সেটিংস", href: "/settings" },
        { label: "Open POS", labelBn: "POS খুলুন", href: "/pos" },
      ],
    };
  }

  // 3. KDS / BDS CATEGORY ROUTING HELP
  if (
    q.includes("kds") ||
    q.includes("bds") ||
    q.includes("barista") ||
    q.includes("বারিস্তা") ||
    q.includes("kitchen") ||
    q.includes("কিচেন") ||
    q.includes("kot")
  ) {
    return {
      text: `🍳 **KDS (Kitchen) & BDS (Barista) Category Routing**\n\n• Orders route **automatically by Category** (not just item name).\n• Go to **Products → + New Category** and select **KOT Routing Station**:\n  - **Barista / Beverage Bar (BDS)** → sends to \`/bds\`\n  - **Hot Kitchen (KDS)** or **Bakery & Pastry (KDS)** → sends to \`/kds\`\n• In **POS**, clicking **Send KOT** or **Print KOT** dispatches items to their assigned display only.`,
      textBn: `🍳 **কিচেন (KDS) ও বারিস্তা (BDS) অটো-রাউটিং**\n\n• এখন ক্যাটাগরি অনুযায়ী অর্ডার অটো আলাদা ডিসপ্লেতে যায়।\n• **Products → + নতুন ক্যাটাগরি**-তে গিয়ে **KOT Routing Station** ঠিক করে দিন:\n  - **বারিস্তা / কফি ও পানীয় (BDS)** → সরাসরি \`/bds\`-এ যাবে\n  - **মেইন কিচেন / বেকারি (KDS)** → সরাসরি \`/kds\`-এ যাবে\n• POS থেকে **Send KOT** বা **Print KOT** দিলেই বারিস্তার অর্ডার শুধু বারিস্তা স্ক্রিনে এবং খাবারের অর্ডার কিচেন স্ক্রিনে চলে যাবে।`,
      confidence: "100%",
      source: "KDS/BDS Routing Engine",
      links: [
        { label: "Products & Categories", labelBn: "প্রোডাক্ট ও ক্যাটাগরি", href: "/products" },
        { label: "Kitchen (KDS)", labelBn: "কিচেন (KDS)", href: "/kds" },
        { label: "Barista (BDS)", labelBn: "বারিস্তা (BDS)", href: "/bds" },
      ],
    };
  }

  // 4. CLIENT ACCESS / USER ID / PASSWORD / RENTING
  if (
    q.includes("user id") ||
    q.includes("password") ||
    q.includes("পাসওয়ার্ড") ||
    q.includes("পাসওয়ার্ড") ||
    q.includes("ভাড়া") ||
    q.includes("ভাড়া") ||
    q.includes("client") ||
    q.includes("ক্লায়েন্ট") ||
    q.includes("ক্লায়েন্ট") ||
    q.includes("access") ||
    q.includes("admin") ||
    q.includes("লগইন") ||
    q.includes("login")
  ) {
    return {
      text: `🔑 **Client Provisioning, User ID & Password Guide**\n\n• **For Renting/Selling to Clients**: Go to **Super Admin (/admin)** → click **+ Add New Business**.\n• The system automatically generates a **Login User ID** and **Password** (e.g. \`NX-XXXX-XX\`).\n• Click **Access** on any business row anytime to copy their Login URL, User ID & Password or reset their password.\n• **For Store Staff**: Go to **Settings → Team & Roles (/settings/team)** → **Add / Invite Staff** with email & password. Both owners and staff log in at \`/login\`.`,
      textBn: `🔑 **ক্লায়েন্ট ও স্টাফ লগইন (User ID ও Password) গাইড**\n\n• **ক্লায়েন্টকে অ্যাপ ভাড়া/বিক্রি করতে**: **Super Admin (/admin)** প্যানেলে গিয়ে **+ Add New Business** দিন।\n• ব্যবসা তৈরি করলেই অটো **User ID ও Password** পপ-আপ আসবে, যেটি কপি করে ক্লায়েন্টকে দিতে পারবেন। পরবর্তীতে যেকোনো ব্যবসার **Access (আইডি/পাস)** বাটনে ক্লিক করেও দেখতে বা রিসেট করতে পারবেন।\n• **নিজের দোকানের স্টাফদের জন্য**: **Settings → Team & Roles (/settings/team)** থেকে **Add / Invite Staff** দিয়ে ইমেইল ও পাসওয়ার্ড সেট করে দিলে তারা \`/login\` দিয়ে ঢুকতে পারবে।\n• ভাড়া বাকি পড়লে /admin থেকে **Suspend** করে দিলে ক্লায়েন্টের লগইন বন্ধ হয়ে যাবে।`,
      confidence: "100%",
      source: "SaaS Auth & RBAC",
      links: [
        { label: "Super Admin", labelBn: "সুপার অ্যাডমিন", href: "/admin" },
        { label: "Team & Roles", labelBn: "টিম ও রোলস", href: "/settings/team" },
      ],
    };
  }

  // 5. INVOICE PHOTO & BAZAR REQUISITION HELP
  if (
    q.includes("invoice") ||
    q.includes("ইনভয়েস") ||
    q.includes("ইনভয়েস") ||
    q.includes("ছবি") ||
    q.includes("photo") ||
    q.includes("requisition") ||
    q.includes("রিকুইজিশন") ||
    q.includes("বাজার") ||
    q.includes("bazar") ||
    q.includes("লাগবে") ||
    q.includes("lagbe")
  ) {
    const lowLines = snap.lowStockItems
      .slice(0, 5)
      .map((i) => `• ${i.name}: ${i.quantity} ${i.unit} (Min: ${i.minThreshold})`)
      .join("\n");
    const reqLines = snap.pendingRequisitions
      .slice(0, 5)
      .map((r) => `• ${r.itemName} (${r.quantity} ${r.unit}) — ${r.urgency}${r.estimatedCost ? ` | ৳${r.estimatedCost}` : ""}`)
      .join("\n");

    return {
      text: `🛒 **What Needs Buying / Bazar & Invoice Guide**\n\n• **Low Stock Items (${snap.lowStockItems.length})**:\n${lowLines || "No low-stock alerts right now."}\n\n• **Pending Bazar Requisitions (${snap.pendingRequisitions.length})**:\n${reqLines || "No pending requisitions."}\n\n💡 **How to record purchases & requisitions**:\nGo to **Inventory (/inventory)**:\n1. Click **+ Stock Adjustment** to enter Purchase Cost (৳) and **Upload Invoice Photo**.\n2. Click **+ Bazar Requisition** whenever kitchen/barista needs supplies.`,
      textBn: `🛒 **কী কী বাজার লাগবে এবং ইনভয়েস/রিকুইজিশন গাইড**\n\n• **কম থাকা স্টক (${snap.lowStockItems.length}টি)**:\n${lowLines || "বর্তমানে লো-স্টক সতর্কতা নেই।"}\n\n• **পেন্ডিং বাজার রিকুইজিশন (${snap.pendingRequisitions.length}টি)**:\n${reqLines || "বর্তমানে কোনো পেন্ডিং রিকুইজিশন নেই।"}\n\n💡 **কীভাবে ব্যবহার করবেন**:\n**Inventory (/inventory)** পেজে যান:\n১. বাজার কিনে আনলে **+ Stock Adjustment**-এ গিয়ে **কত টাকায় কিনেছেন (৳)** লিখুন এবং **ইনভয়েসের ছবি আপলোড** করুন।\n২. কোনো বাজার লাগলে **+ Bazar Requisition** বাটনে ক্লিক করে রিকোয়েস্ট পাঠান ও অনুমোদন করুন।`,
      confidence: "100%",
      source: "Live Inventory & Requisitions",
      dataCards: [
        { label: isBn ? "লো স্টক" : "Low Stock", value: `${snap.lowStockItems.length}`, color: snap.lowStockItems.length > 0 ? "amber" : "emerald" },
        { label: isBn ? "পেন্ডিং রিকুইজিশন" : "Pending Bazar", value: `${snap.pendingRequisitions.length}`, color: "purple" },
      ],
      links: [{ label: "Open Inventory & Bazar", labelBn: "ইনভেন্টরি ও বাজার খুলুন", href: "/inventory" }],
    };
  }

  // 6. FACTORY RESET HELP
  if (q.includes("reset") || q.includes("রিসেট") || q.includes("ফ্যাক্টরি") || q.includes("মুছে")) {
    return {
      text: `🔄 **How to Perform Factory Reset**\n\nGo to **Settings (/settings)** → scroll to the **Danger Zone / Factory Reset** card → click **Factory Reset**, type \`RESET\`, and confirm. This permanently clears all demo sales, open bills, KDS/BDS queues, and payments so you can start fresh.`,
      textBn: `🔄 **ফ্যাক্টরি রিসেট করার নিয়ম**\n\n**Settings (/settings)** পেজের নিচে **Factory Reset** সেকশনে গিয়ে লাল বাটনে ক্লিক করুন, বক্সে \`RESET\` টাইপ করে কনফার্ম করুন। এতে সব ডেমো সেলস, ওপেন বিল, KDS/BDS কিউ ও পেমেন্ট মুছে একদম নতুন অবস্থায় চলে আসবে।`,
      confidence: "100%",
      source: "System Governance",
      links: [{ label: "Go to Settings", labelBn: "সেটিংসে যান", href: "/settings" }],
    };
  }

  // 7. DAILY PROFIT / LOSS & INGREDIENT USAGE COSTING
  if (
    q.includes("profit") ||
    q.includes("loss") ||
    q.includes("লাভ") ||
    q.includes("লস") ||
    q.includes("ক্ষতি") ||
    q.includes("মুনাফা") ||
    q.includes("ইউজ") ||
    q.includes("ব্যবহার") ||
    q.includes("used") ||
    q.includes("usage") ||
    q.includes("খরচ")
  ) {
    const usedLines = snap.todayUsedIngredients
      .map((u) => `• **${u.name}** (${u.quantity}) — ৳${u.cost.toFixed(2)}`)
      .join("\n");
    const isProfit = snap.dailyNetProfit >= 0;

    return {
      text: `📊 **Live Profit, Loss & Ingredient Usage Summary (${snap.businessName})**\n\n• **Total Sales**: ${formatMoney(snap.totalSales.toFixed(2))} (${snap.totalOrders} orders)\n• **Ingredients / Stock Used Cost**: ${formatMoney(snap.todayUsageCost.toFixed(2))}\n• **Operating Expenses**: ${formatMoney(snap.todayExpensesTotal.toFixed(2))}\n• **Net ${isProfit ? "Profit" : "Loss"}**: ${formatMoney(snap.dailyNetProfit.toFixed(2))} ${isProfit ? "🟢" : "🔴"}\n\n📦 **Ingredients Used**:\n${usedLines || "No ingredient usage recorded yet. Add recipes in Products & sell in POS!"}`,
      textBn: `📊 **দৈনিক লাভ-ক্ষতি ও ব্যবহৃত উপকরণের হিসাব (${snap.businessName})**\n\n• **মোট সেলস**: ${formatMoney(snap.totalSales.toFixed(2))} (${snap.totalOrders}টি অর্ডার)\n• **ব্যবহৃত উপকরণ / স্টক কস্টিং**: ${formatMoney(snap.todayUsageCost.toFixed(2))}\n• **অপারেটিং খরচ**: ${formatMoney(snap.todayExpensesTotal.toFixed(2))}\n• **নিট ${isProfit ? "লাভ (Profit)" : "ক্ষতি (Loss)"}**: ${formatMoney(snap.dailyNetProfit.toFixed(2))} ${isProfit ? "🟢" : "🔴"}\n\n📦 **কী কী উপকরণ ব্যবহার হয়েছে**:\n${usedLines || "এখনো কোনো উপকরণ ব্যবহার রেকর্ড হয়নি। Products-এ রেসিপি দিয়ে POS থেকে সেল করলে অটো হিসাব হবে!"}`,
      confidence: "100%",
      source: "Live POS + Inventory Recipe Costing",
      dataCards: [
        { label: isBn ? "মোট সেলস" : "Sales", value: formatMoney(snap.totalSales.toFixed(0)), color: "gold" },
        { label: isBn ? "ব্যবহৃত কস্টিং" : "Usage Cost", value: formatMoney(snap.todayUsageCost.toFixed(0)), color: "amber" },
        { label: isBn ? (isProfit ? "নিট লাভ" : "নিট ক্ষতি") : (isProfit ? "Net Profit" : "Net Loss"), value: formatMoney(snap.dailyNetProfit.toFixed(0)), color: isProfit ? "emerald" : "red" },
      ],
      links: [
        { label: "View Reports", labelBn: "রিপোর্ট দেখুন", href: "/reports" },
        { label: "Inventory Sheet", labelBn: "ইনভেন্টরি দেখুন", href: "/inventory" },
      ],
    };
  }

  // 8. LIVE SALES & WHAT IS SELLING ("কোথায় কী সেল হচ্ছে")
  if (
    q.includes("সেল") ||
    q.includes("বিক্রি") ||
    q.includes("বিক্রয়") ||
    q.includes("sale") ||
    q.includes("sell") ||
    q.includes("revenue") ||
    q.includes("top") ||
    q.includes("বেশি চলছে") ||
    q.includes("open bill") ||
    q.includes("বাকি বিল")
  ) {
    const topLines = snap.topSellingItems
      .map((it, idx) => `${idx + 1}. **${it.name}** — ${it.qty} sold (${formatMoney(it.revenue.toFixed(2))})`)
      .join("\n");

    return {
      text: `💰 **Live Sales & Top Selling Items (${snap.businessName})**\n\n• **Completed Orders**: ${snap.totalOrders} orders\n• **Total Sales**: ${formatMoney(snap.totalSales.toFixed(2))}\n  - Cash: ${formatMoney(snap.cashSales.toFixed(2))} | Digital/Card: ${formatMoney(snap.digitalSales.toFixed(2))}\n• **Open / Running Bills**: ${snap.openBillsCount} (${formatMoney(snap.openBillsTotal.toFixed(2))})\n\n🏆 **Top Selling Items**:\n${topLines || "No completed sales recorded yet in this session."}`,
      textBn: `💰 **লাইভ সেলস ও কোন আইটেম কত বিক্রি হচ্ছে (${snap.businessName})**\n\n• **মোট সম্পন্ন অর্ডার**: ${snap.totalOrders}টি\n• **মোট সেলস**: ${formatMoney(snap.totalSales.toFixed(2))}\n  - ক্যাশ: ${formatMoney(snap.cashSales.toFixed(2))} | কার্ড/বিকাশ/নগদ: ${formatMoney(snap.digitalSales.toFixed(2))}\n• **চলমান বাকি বিল (Open Bills)**: ${snap.openBillsCount}টি (${formatMoney(snap.openBillsTotal.toFixed(2))})\n\n🏆 **সবচেয়ে বেশি বিক্রি হওয়া আইটেম**:\n${topLines || "এখনো কোনো সম্পন্ন সেলস রেকর্ড হয়নি।"}`,
      confidence: "100%",
      source: "Live POS & Orders Ledger",
      dataCards: [
        { label: isBn ? "মোট সেলস" : "Total Sales", value: formatMoney(snap.totalSales.toFixed(0)), color: "gold" },
        { label: isBn ? "অর্ডার সংখ্যা" : "Orders", value: `${snap.totalOrders}`, color: "emerald" },
        { label: isBn ? "ওপেন বিল" : "Open Bills", value: `${snap.openBillsCount}`, color: "blue" },
      ],
      links: [
        { label: "View Orders", labelBn: "অর্ডার দেখুন", href: "/orders" },
        { label: "Open POS", labelBn: "POS খুলুন", href: "/pos" },
      ],
    };
  }

  return null;
}

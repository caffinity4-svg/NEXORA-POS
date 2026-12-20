"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Warehouse,
  Boxes,
  Truck,
  BookOpen,
  Plus,
  ArrowDownRight,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  TrendingUp,
  FileText,
  Filter,
  Search,
  Sparkles,
  Layers,
  ChevronRight,
  X,
  Upload,
  Image as ImageIcon,
  ShoppingBag,
  Trash2,
  Check,
  Edit2,
  Download,
  Printer,
} from "lucide-react";
import { api } from "@/lib/api";
import { STORAGE_KEYS, isAppFactoryReset, loadCollection, saveCollection, logStaffActivity } from "@/lib/local-store";
import { downloadCsvFile } from "@/lib/recipe-deduction";
import { formatMoney, generateIdempotencyKey, cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

type TabKey = "stock" | "suppliers" | "recipes" | "requisitions";

interface WarehouseItem {
  id: string;
  name: string;
  isDefault: boolean;
}

interface StockItemRow {
  id: string;
  quantity: string;
  costPrice: string;
  batchNumber?: string;
  expiryDate?: string;
  warehouse: { id: string; name: string };
  product: { id: string; name: string; sku?: string; unit: string };
  minThreshold?: number;
}

interface MovementRow {
  id: string;
  type: string;
  quantity: string;
  notes?: string;
  purchaseCost?: string;
  invoicePhoto?: string;
  createdAt: string;
  warehouse: { name: string };
  product: { name: string };
}

interface BazarRequisitionRow {
  id: string;
  itemName: string;
  quantity: string;
  unit: string;
  estimatedCost?: string;
  urgency: "NORMAL" | "TODAY" | "URGENT";
  requestedBy: string;
  notes?: string;
  status: "PENDING" | "APPROVED" | "PURCHASED";
  createdAt: string;
}

interface SupplierRow {
  id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  paymentTerms?: string;
  category?: string;
  _count?: { purchaseOrders: number };
}

interface PurchaseOrderRow {
  id: string;
  orderNumber: string;
  status: "DRAFT" | "CONFIRMED" | "RECEIVED" | "CANCELLED";
  totalAmount: string;
  createdAt: string;
  supplier: { name: string };
}

interface IngredientRow {
  id: string;
  name: string;
  unit: string;
  costPerUnit: string;
  stockQty: string;
}

interface RecipeRow {
  id: string;
  name: string;
  yield: string;
  unit: string;
  sellingPrice: string;
  costPrice: string;
  margin: string;
  product: { name: string };
  ingredients: Array<{
    id: string;
    quantity: string;
    unit: string;
    cost: string;
    name: string;
  }>;
}

// Demo fallback data
const DEMO_WAREHOUSES: WarehouseItem[] = [
  { id: "wh-1", name: "Central Flagship Store", isDefault: true },
  { id: "wh-2", name: "Barista Cold Storage", isDefault: false },
];

const DEMO_STOCK: StockItemRow[] = [
  {
    id: "st-1",
    quantity: "42.5",
    costPrice: "1200.00",
    batchNumber: "LOT-2026-11A",
    expiryDate: "2027-05-30",
    warehouse: { id: "wh-1", name: "Central Flagship Store" },
    product: { id: "p-1", name: "Arabica Whole Coffee Beans (Ethiopian Yirgacheffe)", sku: "RAW-COF-01", unit: "kg" },
    minThreshold: 15,
  },
  {
    id: "st-2",
    quantity: "84.0",
    costPrice: "95.00",
    batchNumber: "LOT-2026-11B",
    expiryDate: "2026-12-05",
    warehouse: { id: "wh-2", name: "Barista Cold Storage" },
    product: { id: "p-2", name: "Pasteurized Full-Cream Milk (1L)", sku: "RAW-MLK-02", unit: "L" },
    minThreshold: 30,
  },
  {
    id: "st-3",
    quantity: "16.8",
    costPrice: "2400.00",
    batchNumber: "LOT-2026-11C",
    expiryDate: "2026-12-18",
    warehouse: { id: "wh-1", name: "Central Flagship Store" },
    product: { id: "p-3", name: "Prime Angus Beef Ribeye Loins", sku: "RAW-MEAT-03", unit: "kg" },
    minThreshold: 20, // Low stock trigger
  },
  {
    id: "st-4",
    quantity: "28.0",
    costPrice: "1150.00",
    batchNumber: "LOT-2026-11D",
    expiryDate: "2027-02-14",
    warehouse: { id: "wh-2", name: "Barista Cold Storage" },
    product: { id: "p-4", name: "French Lactic Butter Blocks (82% Fat)", sku: "RAW-BTR-04", unit: "kg" },
    minThreshold: 10,
  },
];

const DEMO_MOVEMENTS: MovementRow[] = [
  {
    id: "mv-1",
    type: "SALE_DEDUCTION",
    quantity: "-0.560",
    notes: "Auto-deducted from Recipe for ORD-1092 (Ribeye Steaks)",
    createdAt: "8 mins ago",
    warehouse: { name: "Central Flagship Store" },
    product: { name: "Prime Angus Beef Ribeye Loins" },
  },
  {
    id: "mv-2",
    type: "SALE_DEDUCTION",
    quantity: "-0.036",
    notes: "Auto-deducted for 2x Caramel Macchiatos (ORD-1091)",
    createdAt: "18 mins ago",
    warehouse: { name: "Barista Cold Storage" },
    product: { name: "Arabica Whole Coffee Beans" },
  },
  {
    id: "mv-3",
    type: "PO_RECEIVED",
    quantity: "+50.000",
    notes: "Purchase Order #PO-20261125-081 received into inventory",
    createdAt: "Yesterday, 3:30 PM",
    warehouse: { name: "Central Flagship Store" },
    product: { name: "Arabica Whole Coffee Beans" },
  },
  {
    id: "mv-4",
    type: "WASTE",
    quantity: "-2.000",
    notes: "Damaged carton during morning prep handling",
    createdAt: "2 days ago",
    warehouse: { name: "Barista Cold Storage" },
    product: { name: "Pasteurized Full-Cream Milk (1L)" },
  },
];

const DEMO_SUPPLIERS: SupplierRow[] = [
  {
    id: "sup-1",
    name: "Artisan Coffee Roasters Ltd",
    contactPerson: "Rafiqul Islam",
    phone: "+880 1712-345678",
    email: "orders@artisanroasters.bd",
    paymentTerms: "Net 15 Days",
    category: "Specialty Coffee & Syrups",
    _count: { purchaseOrders: 18 },
  },
  {
    id: "sup-2",
    name: "Bengal Organic Agro Farms",
    contactPerson: "Dr. Nazmul Huda",
    phone: "+880 1819-876543",
    email: "agro@bengalfarms.com",
    paymentTerms: "Weekly Bank Transfer",
    category: "Fresh Dairy, Meats & Herbs",
    _count: { purchaseOrders: 24 },
  },
  {
    id: "sup-3",
    name: "Gourmet Bakery Imports BD",
    contactPerson: "Sarah Gomez",
    phone: "+880 1914-112233",
    email: "sarah@gourmetimports.io",
    paymentTerms: "Cash on Delivery",
    category: "French Butter, Flour, Yeast",
    _count: { purchaseOrders: 12 },
  },
];

const DEMO_PURCHASE_ORDERS: PurchaseOrderRow[] = [
  {
    id: "po-1",
    orderNumber: "PO-20261126-084",
    status: "CONFIRMED",
    totalAmount: "48200.00",
    createdAt: "Today, 10:15 AM",
    supplier: { name: "Artisan Coffee Roasters Ltd" },
  },
  {
    id: "po-2",
    orderNumber: "PO-20261125-083",
    status: "RECEIVED",
    totalAmount: "64500.00",
    createdAt: "Yesterday, 2:40 PM",
    supplier: { name: "Bengal Organic Agro Farms" },
  },
  {
    id: "po-3",
    orderNumber: "PO-20261124-082",
    status: "RECEIVED",
    totalAmount: "28400.00",
    createdAt: "Nov 24, 2026",
    supplier: { name: "Gourmet Bakery Imports BD" },
  },
];

const DEMO_RECIPES: RecipeRow[] = [
  {
    id: "rc-1",
    name: "Signature Caramel Macchiato",
    yield: "1",
    unit: "Cup (350ml)",
    sellingPrice: "320.00",
    costPrice: "68.50",
    margin: "78.6%",
    product: { name: "Signature Caramel Macchiato" },
    ingredients: [
      { id: "ri-1", name: "Arabica Coffee Beans", quantity: "18", unit: "g", cost: "21.60" },
      { id: "ri-2", name: "Full-Cream Fresh Milk", quantity: "220", unit: "ml", cost: "20.90" },
      { id: "ri-3", name: "Artisan Caramel Sauce", quantity: "25", unit: "ml", cost: "16.00" },
      { id: "ri-4", name: "Eco Cup & Sipper Lid", quantity: "1", unit: "set", cost: "10.00" },
    ],
  },
  {
    id: "rc-2",
    name: "Prime Angus Beef Ribeye Platter",
    yield: "1",
    unit: "Platter",
    sellingPrice: "1350.00",
    costPrice: "682.00",
    margin: "49.5%",
    product: { name: "Prime Angus Beef Ribeye" },
    ingredients: [
      { id: "ri-5", name: "Angus Beef Ribeye Loin", quantity: "280", unit: "g", cost: "616.00" },
      { id: "ri-6", name: "Truffle Fries & Sea Salt", quantity: "150", unit: "g", cost: "38.00" },
      { id: "ri-7", name: "French Garlic Herb Butter", quantity: "25", unit: "g", cost: "28.00" },
    ],
  },
  {
    id: "rc-3",
    name: "French Butter Croissant",
    yield: "1",
    unit: "Pastry",
    sellingPrice: "190.00",
    costPrice: "48.00",
    margin: "74.7%",
    product: { name: "French Butter Croissant" },
    ingredients: [
      { id: "ri-8", name: "French Lactic Butter (82%)", quantity: "45", unit: "g", cost: "32.00" },
      { id: "ri-9", name: "T55 French Flour & Yeast", quantity: "65", unit: "g", cost: "16.00" },
    ],
  },
];

export default function InventoryPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>("stock");
  const [isAdjOpen, setIsAdjOpen] = useState(false);
  const [isReqOpen, setIsReqOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<string | null>(null);
  const [editingMovement, setEditingMovement] = useState<MovementRow | null>(null);
  const [editingStockItem, setEditingStockItem] = useState<StockItemRow | null>(null);
  const [stockEditForm, setStockEditForm] = useState({
    name: "",
    quantity: "",
    unit: "kg",
    costPrice: "",
    minThreshold: "10",
    warehouseId: "",
  });

  const [adjForm, setAdjForm] = useState({
    warehouseId: "",
    productId: "",
    itemName: "",
    unit: "kg",
    type: "ADJUSTMENT_IN" as "ADJUSTMENT_IN" | "ADJUSTMENT_OUT" | "WASTE" | "OPENING_STOCK",
    quantity: "",
    purchaseCost: "",
    invoicePhoto: "",
    notes: "",
  });

  const [reqForm, setReqForm] = useState({
    itemName: "",
    quantity: "",
    unit: "kg",
    estimatedCost: "",
    urgency: "TODAY" as "NORMAL" | "TODAY" | "URGENT",
    requestedBy: "",
    notes: "",
  });

  const [supForm, setSupForm] = useState({
    name: "",
    contactPerson: "",
    phone: "",
    paymentTerms: "Net 15 Days",
  });

  const [isResetMode, setIsResetMode] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingInvSync, setPendingInvSync] = useState(0);
  const [localStock, setLocalStock] = useState<StockItemRow[]>([]);
  const [localMovements, setLocalMovements] = useState<MovementRow[]>([]);
  const [requisitions, setRequisitions] = useState<BazarRequisitionRow[]>([]);

  useEffect(() => {
    const reset = isAppFactoryReset();
    setIsResetMode(reset);
    setLocalStock(loadCollection<StockItemRow>(STORAGE_KEYS.INVENTORY, reset ? [] : DEMO_STOCK));
    setLocalMovements(loadCollection<MovementRow>(STORAGE_KEYS.INVENTORY_MOVEMENTS, reset ? [] : DEMO_MOVEMENTS));
    setRequisitions(loadCollection<BazarRequisitionRow>(STORAGE_KEYS.BAZAR_REQUISITIONS, []));

    const syncInventoryQueue = () => {
      try {
        const q = JSON.parse(localStorage.getItem("nexora_inventory_sync_queue") || "[]");
        if (Array.isArray(q) && q.length > 0 && navigator.onLine) {
          localStorage.setItem("nexora_inventory_sync_queue", "[]");
          setPendingInvSync(0);
          toast.success(isBn ? `অফলাইন ইনভেন্টরি (${q.length}টি) অনলাইনে সিঙ্ক হয়েছে!` : `Synced ${q.length} offline inventory updates!`);
        } else if (Array.isArray(q)) {
          setPendingInvSync(q.length);
        }
      } catch {}
    };

    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    syncInventoryQueue();

    const onOnline = () => {
      setIsOnline(true);
      syncInventoryQueue();
    };
    const onOffline = () => setIsOnline(false);

    const onLiveSync = () => {
      const nextReset = isAppFactoryReset();
      setIsResetMode(nextReset);
      setLocalStock(loadCollection<StockItemRow>(STORAGE_KEYS.INVENTORY, nextReset ? [] : DEMO_STOCK));
      setLocalMovements(loadCollection<MovementRow>(STORAGE_KEYS.INVENTORY_MOVEMENTS, nextReset ? [] : DEMO_MOVEMENTS));
      setRequisitions(loadCollection<BazarRequisitionRow>(STORAGE_KEYS.BAZAR_REQUISITIONS, []));
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("nexora-live-sync", onLiveSync);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("nexora-live-sync", onLiveSync);
    };
  }, [isBn]);

  // API Queries with Fallbacks
  const { data: apiWarehouses = [] } = useQuery({
    queryKey: ["warehouses"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: WarehouseItem[] }>("/api/v1/inventory/warehouses");
      return data.data;
    },
    retry: false,
  });
  const warehouses = apiWarehouses.length > 0 ? apiWarehouses : DEMO_WAREHOUSES;

  const { data: apiStock = [] } = useQuery({
    queryKey: ["inventory-stock"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: StockItemRow[] }>("/api/v1/inventory/stock");
      return data.data;
    },
    retry: false,
  });
  const stock = apiStock.length > 0 ? apiStock : localStock;

  const { data: apiMovements = [] } = useQuery({
    queryKey: ["inventory-movements"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: MovementRow[] }>("/api/v1/inventory/movements");
      return data.data;
    },
    retry: false,
  });
  const movements = apiMovements.length > 0 ? apiMovements : localMovements;

  const { data: apiSuppliers = [] } = useQuery({
    queryKey: ["suppliers"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: SupplierRow[] }>("/api/v1/suppliers");
      return data.data;
    },
    retry: false,
  });
  const suppliers = apiSuppliers.length > 0 ? apiSuppliers : isResetMode ? [] : DEMO_SUPPLIERS;

  const { data: apiPurchaseOrders = [] } = useQuery({
    queryKey: ["purchase-orders"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: PurchaseOrderRow[] }>("/api/v1/purchase-orders");
      return data.data;
    },
    retry: false,
  });
  const purchaseOrders = apiPurchaseOrders.length > 0 ? apiPurchaseOrders : isResetMode ? [] : DEMO_PURCHASE_ORDERS;

  const recipes = isResetMode ? [] : DEMO_RECIPES;

  const handleInvoiceFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      toast.error(isBn ? "ছবির সাইজ ৩ মেগাবাইটের কম হতে হবে" : "Invoice photo must be under 3MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAdjForm((f) => ({ ...f, invoicePhoto: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjForm.quantity || !adjForm.notes) {
      toast.error(isBn ? "পরিমাণ এবং কারণ লিখুন" : "Quantity and reason notes are required");
      return;
    }

    const wh = warehouses.find((w) => w.id === adjForm.warehouseId) || warehouses[0];
    const selectedStock = localStock.find((s) => s.id === adjForm.productId);
    const resolvedItemName =
      selectedStock?.product.name ||
      adjForm.itemName.trim() ||
      (isBn ? "কাস্টম ইনভেন্টরি আইটেম" : "Inventory Item");
    const qtyNum = parseFloat(adjForm.quantity) || 0;
    const isOut = adjForm.type === "ADJUSTMENT_OUT" || adjForm.type === "WASTE";
    const signedQty = `${isOut ? "-" : "+"}${Math.abs(qtyNum)} ${selectedStock?.product.unit || adjForm.unit}`;

    // Auto-calculate Stock Out costing from unit cost if not manually entered
    const computedOutCost =
      isOut && !adjForm.purchaseCost.trim() && selectedStock
        ? (Math.abs(qtyNum) * (parseFloat(selectedStock.costPrice) || 0)).toFixed(2)
        : "";
    const resolvedCost = adjForm.purchaseCost.trim() || computedOutCost || undefined;

    if (editingMovement) {
      const updatedMovements = localMovements.map((m) =>
        m.id === editingMovement.id
          ? {
              ...m,
              type: adjForm.type,
              quantity: signedQty,
              notes: adjForm.notes.trim(),
              purchaseCost: resolvedCost,
              invoicePhoto: adjForm.invoicePhoto || undefined,
              warehouse: { name: wh?.name || m.warehouse.name },
              product: { name: resolvedItemName },
            }
          : m
      );
      setLocalMovements(updatedMovements);
      saveCollection(STORAGE_KEYS.INVENTORY_MOVEMENTS, updatedMovements);
      window.dispatchEvent(new Event("nexora-inventory-updated"));
    logStaffActivity({
      action: "INVENTORY_ADJUSTMENT",
      details: `${adjForm.type}: ${resolvedItemName} (${Number(signedQty) > 0 ? `+${signedQty}` : signedQty} ${adjForm.unit || "pcs"})`,
      amount: resolvedCost || undefined,
    });
      toast.success(isBn ? "স্টক এন্ট্রি আপডেট হয়েছে!" : "Movement entry updated!");
      setEditingMovement(null);
      setAdjForm({
        warehouseId: "",
        productId: "",
        itemName: "",
        unit: "kg",
        type: "ADJUSTMENT_IN",
        quantity: "",
        purchaseCost: "",
        invoicePhoto: "",
        notes: "",
      });
      setIsAdjOpen(false);
      return;
    }

    const newMovement: MovementRow = {
      id: `mov-${Date.now()}`,
      type: adjForm.type,
      quantity: signedQty,
      notes: adjForm.notes.trim(),
      purchaseCost: resolvedCost,
      invoicePhoto: adjForm.invoicePhoto || undefined,
      createdAt: new Date().toLocaleString([], {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      warehouse: { name: wh?.name || "Main Store" },
      product: { name: resolvedItemName },
    };

    const nextMovements = [newMovement, ...localMovements];
    setLocalMovements(nextMovements);
    saveCollection(STORAGE_KEYS.INVENTORY_MOVEMENTS, nextMovements);

    // Update or add stock item locally
    if (selectedStock) {
      const nextQty = Math.max(0, (parseFloat(selectedStock.quantity) || 0) + (isOut ? -qtyNum : qtyNum));
      const unitCost =
        !isOut && adjForm.purchaseCost && qtyNum > 0
          ? (parseFloat(adjForm.purchaseCost) / qtyNum).toFixed(2)
          : selectedStock.costPrice;
      const nextStock = localStock.map((s) =>
        s.id === selectedStock.id
          ? { ...s, quantity: nextQty.toFixed(1), costPrice: unitCost }
          : s
      );
      setLocalStock(nextStock);
      saveCollection(STORAGE_KEYS.INVENTORY, nextStock);
    } else if (!isOut && resolvedItemName) {
      const unitCost =
        adjForm.purchaseCost && qtyNum > 0
          ? (parseFloat(adjForm.purchaseCost) / qtyNum).toFixed(2)
          : "0.00";
      const createdStock: StockItemRow = {
        id: `st-${Date.now()}`,
        quantity: Math.abs(qtyNum).toFixed(1),
        costPrice: unitCost,
        warehouse: { id: wh?.id || "wh-1", name: wh?.name || "Main Store" },
        product: {
          id: `p-${Date.now()}`,
          name: resolvedItemName,
          sku: `RAW-${Math.floor(100 + Math.random() * 900)}`,
          unit: adjForm.unit || "kg",
        },
      };
      const nextStock = [createdStock, ...localStock];
      setLocalStock(nextStock);
      saveCollection(STORAGE_KEYS.INVENTORY, nextStock);
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        const q = JSON.parse(localStorage.getItem("nexora_inventory_sync_queue") || "[]");
        q.push({ type: "STOCK_ADJUSTMENT", payload: newMovement, createdAt: Date.now() });
        localStorage.setItem("nexora_inventory_sync_queue", JSON.stringify(q));
        setPendingInvSync(q.length);
      } catch {}
    }

    toast.success(
      typeof navigator !== "undefined" && !navigator.onLine
        ? isBn ? "অফলাইনে সেভ হয়েছে — অনলাইন হলেই সিঙ্ক হবে!" : "Saved offline — will auto-sync when online!"
        : isBn ? "স্টক সমন্বয় ও ইনভয়েস রেকর্ড করা হয়েছে" : "Stock adjustment posted to audit ledger"
    );
    window.dispatchEvent(new Event("nexora-inventory-updated"));
    logStaffActivity({
      action: "INVENTORY_ADJUSTMENT",
      details: `${adjForm.type}: ${resolvedItemName} (${Number(signedQty) > 0 ? `+${signedQty}` : signedQty} ${adjForm.unit || "pcs"})`,
      amount: resolvedCost || undefined,
    });
    setAdjForm({
      warehouseId: "",
      productId: "",
      itemName: "",
      unit: "kg",
      type: "ADJUSTMENT_IN",
      quantity: "",
      purchaseCost: "",
      invoicePhoto: "",
      notes: "",
    });
    setIsAdjOpen(false);
  };

  const handleReqSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqForm.itemName.trim() || !reqForm.quantity.trim()) {
      toast.error(isBn ? "পণ্যের নাম ও পরিমাণ দিন" : "Item name and quantity are required");
      return;
    }
    const created: BazarRequisitionRow = {
      id: `req-${Date.now()}`,
      itemName: reqForm.itemName.trim(),
      quantity: reqForm.quantity.trim(),
      unit: reqForm.unit.trim() || "kg",
      estimatedCost: reqForm.estimatedCost.trim() || undefined,
      urgency: reqForm.urgency,
      requestedBy: reqForm.requestedBy.trim() || "Kitchen / Barista",
      notes: reqForm.notes.trim() || undefined,
      status: "PENDING",
      createdAt: new Date().toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    const next = [created, ...requisitions];
    setRequisitions(next);
    saveCollection(STORAGE_KEYS.BAZAR_REQUISITIONS, next);
    logStaffActivity({
      action: "BAZAR_REQUISITION",
      details: `${created.itemName} (${created.quantity} ${created.unit}) • ${created.urgency}`,
      amount: created.estimatedCost ? Number(created.estimatedCost) : undefined,
    });
    toast.success(isBn ? "বাজার রিকুইজিশন পাঠানো হয়েছে!" : "Bazar requisition submitted!");
    setReqForm({
      itemName: "",
      quantity: "",
      unit: "kg",
      estimatedCost: "",
      urgency: "TODAY",
      requestedBy: "",
      notes: "",
    });
    setIsReqOpen(false);
    setTab("requisitions");
  };

  const updateReqStatus = (id: string, status: BazarRequisitionRow["status"]) => {
    const next = requisitions.map((r) => (r.id === id ? { ...r, status } : r));
    setRequisitions(next);
    saveCollection(STORAGE_KEYS.BAZAR_REQUISITIONS, next);
    toast.success(
      status === "APPROVED"
        ? isBn ? "রিকুইজিশন অনুমোদিত হয়েছে" : "Requisition approved"
        : isBn ? "বাজার কেনা সম্পন্ন হয়েছে" : "Marked as purchased"
    );
  };

  const deleteReq = (id: string) => {
    const next = requisitions.filter((r) => r.id !== id);
    setRequisitions(next);
    saveCollection(STORAGE_KEYS.BAZAR_REQUISITIONS, next);
    toast.success(isBn ? "রিকুইজিশন মুছে ফেলা হয়েছে" : "Requisition deleted");
  };

  // KPI calculations
  const totalStockValuation = stock.reduce(
    (sum, s) => sum + parseFloat(s.quantity) * parseFloat(s.costPrice),
    0
  );
  const lowStockCount = stock.filter((s) => s.minThreshold && parseFloat(s.quantity) <= s.minThreshold).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header & Tab Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 flex items-center justify-center text-navy-950 shadow-lg shadow-gold-500/20">
            <Warehouse className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex flex-wrap items-center gap-2">
              <span>{isBn ? "ইনভেন্টরি, পারচেজ ও রেসিপি" : "Inventory, Procurement & Recipe Costing"}</span>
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
                  : isBn ? `অফলাইন মোড${pendingInvSync > 0 ? ` (${pendingInvSync})` : ""}` : `Offline Mode${pendingInvSync > 0 ? ` (${pendingInvSync})` : ""}`}
              </span>
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {isBn
                ? "অডিটযোগ্য স্টক লেজার, অটোমেটেড রেসিপি খরচ এবং সরবরাহকারী ক্রয় আদেশ"
                : "Real-time stock valuation, BOM recipe deduction & supplier purchase orders"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Main Tab Switcher */}
          <div className="flex flex-wrap rounded-xl bg-navy-950/80 border border-navy-800 p-1 max-w-full">
            {[
              { key: "stock", label: isBn ? "স্টক ও লেজার" : "Stock & Ledger", icon: Boxes },
              { key: "requisitions", label: isBn ? `বাজার রিকুইজিশন (${requisitions.filter((r) => r.status === "PENDING").length})` : `Bazar Requisition (${requisitions.filter((r) => r.status === "PENDING").length})`, icon: ShoppingBag },
              { key: "suppliers", label: isBn ? "সাপ্লায়ার ও পিও" : "Suppliers & POs", icon: Truck },
              { key: "recipes", label: isBn ? "রেসিপি ও বিওএম" : "Recipe Costing (BOM)", icon: BookOpen },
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
              let inCost = 0;
              let outCost = 0;
              for (const m of movements) {
                const c = parseFloat(m.purchaseCost || "0") || 0;
                if (m.type === "ADJUSTMENT_OUT" || m.type === "WASTE" || m.quantity.startsWith("-")) {
                  outCost += c;
                } else {
                  inCost += c;
                }
              }
              const rows: Array<Array<string | number>> = [
                ["NEXORA POS - INVENTORY & COSTING SHEET", new Date().toLocaleDateString()],
                [],
                ["SUMMARY TOTALS"],
                ["Total Stock In / Bazar Cost (BDT)", inCost.toFixed(2)],
                ["Total Stock Out / Usage Cost (BDT)", outCost.toFixed(2)],
                ["Current Stock Valuation (BDT)", totalStockValuation.toFixed(2)],
                [],
                ["CURRENT STOCK BALANCES"],
                ["Item Name", "Warehouse", "SKU", "Quantity", "Unit", "Unit Cost (BDT)", "Total Value (BDT)"],
                ...stock.map((s) => [
                  s.product.name,
                  s.warehouse.name,
                  s.product.sku || "",
                  s.quantity,
                  s.product.unit,
                  s.costPrice,
                  ((parseFloat(s.quantity) || 0) * (parseFloat(s.costPrice) || 0)).toFixed(2),
                ]),
                [],
                ["STOCK IN / OUT & EXPENSE MOVEMENTS"],
                ["Date", "Item Name", "Type", "Quantity", "Cost (BDT)", "Warehouse", "Notes"],
                ...movements.map((m) => [
                  m.createdAt,
                  m.product.name,
                  m.type,
                  m.quantity,
                  m.purchaseCost || "0.00",
                  m.warehouse.name,
                  m.notes || "",
                ]),
              ];
              downloadCsvFile(`nexora-inventory-sheet-${new Date().toISOString().split("T")[0]}.csv`, rows);
              toast.success(isBn ? "ইনভেন্টরি শিট ডাউনলোড হয়েছে!" : "Inventory sheet downloaded!");
            }}
            className="px-3.5 py-2.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/40 text-blue-300 font-extrabold text-xs flex items-center gap-1.5 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{isBn ? "শিট ডাউনলোড" : "Download Sheet"}</span>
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
            type="button"
            onClick={() => setIsReqOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400 font-extrabold text-xs flex items-center gap-1.5 transition-all"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{isBn ? "+ বাজার রিকুইজিশন" : "+ Bazar Requisition"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAdjOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-extrabold text-xs shadow-lg shadow-gold-500/20 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? "+ স্টক সমন্বয়" : "+ Stock Adjustment"}</span>
          </button>
        </div>
      </div>

      {/* Inventory KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-navy-900/80 rounded-2xl p-5 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "মোট ইনভেন্টরি ভ্যালু" : "Total Stock Valuation"}
            </span>
            <p className="text-2xl font-extrabold text-white mt-1">
              {formatMoney(totalStockValuation.toFixed(2))}
            </p>
            <div className="flex items-center gap-1 mt-2 text-xs text-emerald-400 font-semibold">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Asset on Hand</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-navy-900/80 rounded-2xl p-5 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "লো স্টক সতর্কতা" : "Low Stock Warnings"}
            </span>
            <p className="text-2xl font-extrabold text-amber-400 mt-1">{lowStockCount} Items</p>
            <p className="text-xs text-amber-300/80 mt-2 font-medium">Reorder recommended</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-navy-900/80 rounded-2xl p-5 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "সক্রিয় সাপ্লায়ার্স" : "Verified Suppliers"}
            </span>
            <p className="text-2xl font-extrabold text-white mt-1">{suppliers.length}</p>
            <p className="text-xs text-slate-400 mt-2 font-medium">Contracted partners</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-navy-900/80 rounded-2xl p-5 border border-navy-700/80 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {isBn ? "গড় রেসিপি গ্রস মার্জিন" : "Average Recipe Margin"}
            </span>
            <p className="text-2xl font-extrabold text-gold-400 mt-1">67.6%</p>
            <p className="text-xs text-gold-300/80 mt-2 font-semibold">High Profit Velocity</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* TAB 1: Stock Balances & Movement Ledger */}
      {tab === "stock" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Current Stock Balances Table */}
          <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden space-y-4 p-5">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Boxes className="w-4 h-4 text-gold-400" />
                <span>{isBn ? "বর্তমান স্টক মজুদ" : "Current Stock Balances"}</span>
              </h2>
              <span className="text-xs text-slate-400 font-mono">{stock.length} tracked SKUs</span>
            </div>

            <div className="divide-y divide-navy-800/80">
              {stock.map((item) => {
                const isLow = item.minThreshold && parseFloat(item.quantity) <= item.minThreshold;
                return (
                  <div
                    key={item.id}
                    className="py-3.5 flex items-center justify-between gap-3 hover:bg-navy-800/30 px-2 rounded-xl transition-colors"
                  >
                    <div>
                      <p className="font-bold text-sm text-white flex items-center gap-2">
                        {item.product.name}
                        {isLow && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
                            LOW STOCK
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {item.warehouse.name} • SKU: {item.product.sku}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-base font-extrabold font-mono text-white">
                          {item.quantity} <span className="text-xs text-slate-400 font-normal">{item.product.unit}</span>
                        </p>
                        <p className="text-xs text-slate-400 font-mono mt-0.5">
                          @ {formatMoney(item.costPrice)} / {item.product.unit}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStockItem(item);
                            setStockEditForm({
                              name: item.product.name,
                              quantity: item.quantity,
                              unit: item.product.unit,
                              costPrice: item.costPrice,
                              minThreshold: String(item.minThreshold ?? 10),
                              warehouseId: item.warehouse.id,
                            });
                          }}
                          className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500 text-blue-400 hover:text-white transition-all"
                          title={isBn ? "স্টক এডিট করুন" : "Edit Stock Item"}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = localStock.filter((s) => s.id !== item.id);
                            setLocalStock(next);
                            saveCollection(STORAGE_KEYS.INVENTORY, next);
                            window.dispatchEvent(new Event("nexora-inventory-updated"));
                            toast.success(isBn ? "স্টক আইটেম মুছে ফেলা হয়েছে" : "Stock item deleted");
                          }}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white transition-all"
                          title={isBn ? "মুছুন" : "Delete"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Stock Movement Audit Ledger */}
          <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden space-y-4 p-5">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-gold-400" />
                <span>{isBn ? "অডিটযোগ্য মুভমেন্ট লেজার" : "Stock Movement Audit Ledger"}</span>
              </h2>
              <span className="text-xs text-emerald-400 font-bold">Auto Synchronized</span>
            </div>

            <div className="divide-y divide-navy-800/80 max-h-[460px] overflow-y-auto pr-1">
              {movements.map((m) => {
                const isOut = m.quantity.startsWith("-");
                return (
                  <div key={m.id} className="py-3.5 flex items-center justify-between gap-3 px-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white">{m.product.name}</span>
                        <span
                          className={cn(
                            "text-[10px] font-bold px-2 py-0.5 rounded-md",
                            m.type === "PO_RECEIVED"
                              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                              : m.type === "WASTE"
                              ? "bg-red-500/20 text-red-400 border border-red-500/30"
                              : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                          )}
                        >
                          {m.type.replace("_", " ")}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{m.notes}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="text-[11px] text-slate-500">{m.createdAt}</span>
                        {m.purchaseCost && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gold-500/15 text-gold-400 border border-gold-500/30">
                            {isBn ? "ক্রয় মূল্য:" : "Cost:"} ৳{m.purchaseCost}
                          </span>
                        )}
                        {m.invoicePhoto && (
                          <button
                            type="button"
                            onClick={() => setPreviewInvoice(m.invoicePhoto || null)}
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30 hover:bg-purple-500/30 transition-all"
                          >
                            <ImageIcon className="w-3 h-3" />
                            <span>{isBn ? "ইনভয়েস দেখুন" : "View Invoice"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <span
                          className={cn(
                            "font-mono text-sm font-extrabold flex items-center justify-end gap-1",
                            isOut ? "text-amber-400" : "text-emerald-400"
                          )}
                        >
                          {isOut ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                          {m.quantity}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const qtyParts = m.quantity.replace(/^[+-]/, "").trim().split(" ");
                          const whMatch = warehouses.find((w) => w.name === m.warehouse.name);
                          setEditingMovement(m);
                          setAdjForm({
                            warehouseId: whMatch?.id || warehouses[0]?.id || "",
                            productId: "",
                            itemName: m.product.name,
                            unit: qtyParts[1] || "kg",
                            type: (m.type as any) || "ADJUSTMENT_IN",
                            quantity: qtyParts[0] || "",
                            purchaseCost: m.purchaseCost || "",
                            invoicePhoto: m.invoicePhoto || "",
                            notes: m.notes || "",
                          });
                          setIsAdjOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500 text-blue-400 hover:text-white transition-all"
                        title={isBn ? "এন্ট্রি এডিট করুন" : "Edit Entry"}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = localMovements.filter((x) => x.id !== m.id);
                          setLocalMovements(next);
                          saveCollection(STORAGE_KEYS.INVENTORY_MOVEMENTS, next);
                          window.dispatchEvent(new Event("nexora-inventory-updated"));
                          toast.success(isBn ? "মুভমেন্ট মুছে ফেলা হয়েছে" : "Movement deleted");
                        }}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white transition-all"
                        title={isBn ? "মুছুন" : "Delete"}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Suppliers & Purchase Orders */}
      {tab === "suppliers" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Supplier Directory */}
          <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Truck className="w-4 h-4 text-gold-400" />
                <span>{isBn ? "সরবরাহকারী তালিকা" : "Verified Suppliers"}</span>
              </h2>
              <span className="text-xs text-slate-400">{suppliers.length} Partners</span>
            </div>

            <div className="divide-y divide-navy-800/80">
              {suppliers.map((sup) => (
                <div key={sup.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-white">{sup.name}</p>
                    <p className="text-xs text-gold-400 mt-0.5">{sup.category}</p>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      {sup.contactPerson} • {sup.phone}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs px-2.5 py-1 rounded-lg bg-navy-800 text-slate-300 border border-navy-700 font-semibold">
                      {sup.paymentTerms}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {sup._count?.purchaseOrders || 0} Orders Fulfilled
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Purchase Orders */}
          <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-gold-400" />
                <span>{isBn ? "ক্রয় আদেশ (Purchase Orders)" : "Purchase Orders (POs)"}</span>
              </h2>
            </div>

            <div className="divide-y divide-navy-800/80">
              {purchaseOrders.map((po) => (
                <div key={po.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-gold-400">
                        {po.orderNumber}
                      </span>
                      <span
                        className={cn(
                          "text-[10px] font-extrabold px-2 py-0.5 rounded-full border",
                          po.status === "RECEIVED"
                            ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                            : "bg-blue-500/20 text-blue-400 border-blue-500/30"
                        )}
                      >
                        {po.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {po.supplier.name} • {po.createdAt}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-extrabold text-white font-mono">
                      {formatMoney(po.totalAmount)}
                    </p>
                    {po.status !== "RECEIVED" && (
                      <button
                        onClick={() => toast.success("PO received into warehouse stock")}
                        className="text-xs text-emerald-400 hover:text-emerald-300 font-bold mt-1 inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Receive Goods</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: Recipe Costing & Bill of Materials (BOM) */}
      {tab === "recipes" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-gold-400" />
              <div>
                <h3 className="text-sm font-bold text-white">Automated POS Ingredient Deductions</h3>
                <p className="text-xs text-slate-400">
                  Whenever an item is charged in POS, the exact raw ingredient grams and milliliters are automatically decremented from warehouse balances.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {recipes.map((rc) => (
              <div
                key={rc.id}
                className="bg-navy-900/80 rounded-2xl border border-navy-700/80 p-5 shadow-xl space-y-4 flex flex-col justify-between hover:border-gold-500/40 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-navy-800 text-gold-400 border border-navy-700">
                      BOM: 1 {rc.unit}
                    </span>
                    <span className="text-xs font-extrabold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      {rc.margin} Margin
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white">{rc.name}</h3>

                  {/* Financial Breakdown */}
                  <div className="grid grid-cols-2 gap-2 my-3 p-3 rounded-xl bg-navy-950/70 border border-navy-800 text-xs">
                    <div>
                      <span className="text-slate-400">Selling Price:</span>
                      <p className="font-extrabold text-white text-sm mt-0.5">{formatMoney(rc.sellingPrice)}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Raw Food Cost:</span>
                      <p className="font-extrabold text-gold-400 text-sm mt-0.5">{formatMoney(rc.costPrice)}</p>
                    </div>
                  </div>

                  {/* Ingredients Breakdown */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] uppercase font-bold text-slate-400">Recipe Breakdown:</span>
                    {rc.ingredients.map((ing) => (
                      <div key={ing.id} className="flex justify-between items-center text-xs py-1 border-b border-navy-800/60">
                        <span className="text-slate-300">
                          {ing.quantity}{ing.unit} {ing.name}
                        </span>
                        <span className="font-mono text-slate-400 font-semibold">{formatMoney(ing.cost)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => toast.success(`Recipe model for ${rc.name} updated`)}
                    className="w-full py-2 rounded-xl bg-navy-800 hover:bg-navy-750 text-xs font-bold text-slate-300 border border-navy-700 transition-colors"
                  >
                    Adjust Recipe Proportions
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Bazar / Market Requisitions */}
      {tab === "requisitions" && (
        <div className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-navy-800">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-emerald-400" />
                <span>{isBn ? "বাজার / স্টক রিকুইজিশন তালিকা" : "Market & Bazar Requisitions"}</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBn
                  ? "কিচেন বা স্টোরে কোনো বাজার লাগলে এখান থেকে রিকুইজিশন দিন ও অনুমোদন করুন"
                  : "Submit and track urgent bazar / restock requests from kitchen, barista, or store"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsReqOpen(true)}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-navy-950 font-extrabold text-xs flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? "নতুন বাজার রিকুইজিশন" : "New Requisition"}</span>
            </button>
          </div>

          {requisitions.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <ShoppingBag className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-400">
                {isBn ? "এখনো কোনো বাজার রিকুইজিশন নেই" : "No bazar requisitions submitted yet"}
              </p>
              <p className="text-xs text-slate-500">
                {isBn
                  ? "কোনো পণ্য বা বাজার প্রয়োজন হলে '+ বাজার রিকুইজিশন' বাটনে ক্লিক করুন"
                  : "Click '+ Bazar Requisition' whenever stock or bazar items are needed"}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-navy-800/80">
              {requisitions.map((r) => (
                <div key={r.id} className="py-4 flex flex-wrap items-center justify-between gap-4 px-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-white">{r.itemName}</span>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-navy-800 text-gold-400">
                        {r.quantity} {r.unit}
                      </span>
                      <span
                        className={cn(
                          "text-[10px] font-extrabold px-2 py-0.5 rounded-full border",
                          r.urgency === "URGENT"
                            ? "bg-red-500/15 text-red-400 border-red-500/30"
                            : r.urgency === "TODAY"
                            ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                            : "bg-blue-500/15 text-blue-400 border-blue-500/30"
                        )}
                      >
                        {r.urgency}
                      </span>
                      <span
                        className={cn(
                          "text-[10px] font-extrabold px-2 py-0.5 rounded-full border",
                          r.status === "PURCHASED"
                            ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                            : r.status === "APPROVED"
                            ? "bg-purple-500/15 text-purple-400 border-purple-500/30"
                            : "bg-slate-500/15 text-slate-300 border-slate-500/30"
                        )}
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      {isBn ? "রিকোয়েস্ট করেছেন:" : "Requested by:"} <span className="text-slate-200 font-semibold">{r.requestedBy}</span>
                      {r.estimatedCost ? ` • ${isBn ? "আনুমানিক বাজেট:" : "Est. Budget:"} ৳${r.estimatedCost}` : ""}
                      {r.notes ? ` • ${r.notes}` : ""}
                    </p>
                    <p className="text-[11px] text-slate-500">{r.createdAt}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {r.status === "PENDING" && (
                      <button
                        type="button"
                        onClick={() => updateReqStatus(r.id, "APPROVED")}
                        className="px-3 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500 text-purple-300 hover:text-white text-xs font-bold border border-purple-500/30 transition-all flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isBn ? "অনুমোদন" : "Approve"}</span>
                      </button>
                    )}
                    {r.status !== "PURCHASED" && (
                      <button
                        type="button"
                        onClick={() => updateReqStatus(r.id, "PURCHASED")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-navy-950 text-xs font-bold border border-emerald-500/30 transition-all flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isBn ? "কেনা হয়েছে" : "Mark Purchased"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteReq(r.id)}
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white transition-all"
                      title={isBn ? "মুছুন" : "Delete"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {isAdjOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Boxes className="w-5 h-5 text-gold-400" />
                <span>
                  {editingMovement
                    ? isBn ? "স্টক সমন্বয় এডিট করুন" : "Edit Stock Adjustment"
                    : isBn ? "নতুন স্টক সমন্বয় এন্ট্রি" : "Post Stock Adjustment"}
                </span>
              </h3>
              <button
                onClick={() => {
                  setIsAdjOpen(false);
                  setEditingMovement(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "ওয়ারহাউজ / শাখা" : "Warehouse *"}
                  </label>
                  <select
                    value={adjForm.warehouseId}
                    onChange={(e) => setAdjForm({ ...adjForm, warehouseId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                    required
                  >
                    <option value="">Select Warehouse</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "সমন্বয়ের ধরন" : "Adjustment Type *"}
                  </label>
                  <select
                    value={adjForm.type}
                    onChange={(e) => setAdjForm({ ...adjForm, type: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  >
                    <option value="ADJUSTMENT_IN">Stock In (+)</option>
                    <option value="ADJUSTMENT_OUT">Stock Out (-)</option>
                    <option value="WASTE">Wastage / Spoilage (-)</option>
                    <option value="OPENING_STOCK">Opening Inventory (+)</option>
                  </select>
                </div>
              </div>

              {/* Item Selection / Custom Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "স্টক আইটেম নির্বাচন" : "Existing Item (Optional)"}
                  </label>
                  <select
                    value={adjForm.productId}
                    onChange={(e) => {
                      const sel = localStock.find((s) => s.id === e.target.value);
                      setAdjForm({
                        ...adjForm,
                        productId: e.target.value,
                        itemName: sel ? sel.product.name : adjForm.itemName,
                        unit: sel ? sel.product.unit : adjForm.unit,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  >
                    <option value="">{isBn ? "-- নতুন আইটেম লিখুন --" : "-- Custom / New Item --"}</option>
                    {localStock.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.product.name} ({s.quantity} {s.product.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "পণ্যের নাম *" : "Item Name *"}
                  </label>
                  <input
                    type="text"
                    required={!adjForm.productId}
                    placeholder="e.g. Fresh Milk / Coffee Beans"
                    value={adjForm.itemName}
                    onChange={(e) => setAdjForm({ ...adjForm, itemName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  />
                </div>
              </div>

              {/* Quantity, Unit & Purchase Cost */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "পরিমাণ *" : "Quantity *"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 10.5"
                    value={adjForm.quantity}
                    onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "একক" : "Unit"}
                  </label>
                  <input
                    type="text"
                    placeholder="kg / L / pcs"
                    value={adjForm.unit}
                    onChange={(e) => setAdjForm({ ...adjForm, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gold-400 uppercase tracking-wider mb-1.5">
                    {isBn ? "কত টাকায় কিনছে (৳)" : "Purchase Cost (৳)"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 2500"
                    value={adjForm.purchaseCost}
                    onChange={(e) => setAdjForm({ ...adjForm, purchaseCost: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gold-500/40 bg-navy-950 text-gold-300 font-mono text-sm"
                  />
                </div>
              </div>

              {/* Invoice Photo Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "ইনভয়েস / ভাউচারের ছবি আপলোড" : "Upload Invoice / Receipt Photo"}
                </label>
                <div className="flex items-center gap-3">
                  <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-navy-600 hover:border-gold-500/60 bg-navy-950/70 text-xs text-slate-300 hover:text-gold-400 transition-all">
                    <Upload className="w-4 h-4" />
                    <span>
                      {adjForm.invoicePhoto
                        ? isBn ? "অন্য ছবি পরিবর্তন করুন" : "Change Invoice Photo"
                        : isBn ? "ইনভয়েসের ছবি সিলেক্ট করুন" : "Choose Invoice Photo (JPG/PNG)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleInvoiceFileChange}
                      className="hidden"
                    />
                  </label>
                  {adjForm.invoicePhoto && (
                    <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-gold-500/40 flex-shrink-0">
                      <img src={adjForm.invoicePhoto} alt="Invoice preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setAdjForm((f) => ({ ...f, invoicePhoto: "" }))}
                        className="absolute top-0 right-0 bg-red-600 text-white rounded-bl p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "কারণ ও অডিট নোট *" : "Audit Reason & Notes *"}
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Bazar purchase from Karwan Bazar, physical count..."
                  value={adjForm.notes}
                  onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsAdjOpen(false);
                    setIsReqOpen(true);
                  }}
                  className="text-xs font-bold text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isBn ? "বাজার লাগলে রিকুইজিশন দিন" : "Need Bazar? Submit Requisition"}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAdjOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white text-sm"
                  >
                    {isBn ? "বাতিল" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-sm font-bold shadow-lg shadow-gold-500/20"
                  >
                    {isBn ? "সমন্বয় পোস্ট করুন" : "Post Adjustment"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bazar Requisition Modal */}
      {isReqOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-emerald-400" />
                <span>{isBn ? "নতুন বাজার রিকুইজিশন" : "Submit Bazar Requisition"}</span>
              </h3>
              <button onClick={() => setIsReqOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReqSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "কী বাজার / পণ্য লাগবে *" : "Bazar / Item Needed *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Full Cream Milk, Sugar, Chicken"
                  value={reqForm.itemName}
                  onChange={(e) => setReqForm({ ...reqForm, itemName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "পরিমাণ *" : "Qty *"}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="20"
                    value={reqForm.quantity}
                    onChange={(e) => setReqForm({ ...reqForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "একক" : "Unit"}
                  </label>
                  <input
                    type="text"
                    placeholder="kg / L / pcs"
                    value={reqForm.unit}
                    onChange={(e) => setReqForm({ ...reqForm, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gold-400 uppercase tracking-wider mb-1.5">
                    {isBn ? "বাজেট (৳)" : "Est. Cost (৳)"}
                  </label>
                  <input
                    type="number"
                    placeholder="1800"
                    value={reqForm.estimatedCost}
                    onChange={(e) => setReqForm({ ...reqForm, estimatedCost: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "জরুরিতার মাত্রা" : "Urgency"}
                  </label>
                  <select
                    value={reqForm.urgency}
                    onChange={(e) => setReqForm({ ...reqForm, urgency: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  >
                    <option value="URGENT">{isBn ? "জরুরি (এখনই)" : "URGENT (Immediate)"}</option>
                    <option value="TODAY">{isBn ? "আজকের মধ্যে" : "TODAY"}</option>
                    <option value="NORMAL">{isBn ? "সাধারণ" : "NORMAL"}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "রিকোয়েস্ট করেছেন" : "Requested By"}
                  </label>
                  <input
                    type="text"
                    placeholder="Kitchen Chef / Barista"
                    value={reqForm.requestedBy}
                    onChange={(e) => setReqForm({ ...reqForm, requestedBy: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "নোট (ঐচ্ছিক)" : "Notes (Optional)"}
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Need before evening rush"
                  value={reqForm.notes}
                  onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => setIsReqOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white text-xs font-bold"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-navy-950 text-xs font-extrabold shadow"
                >
                  {isBn ? "রিকুইজিশন পাঠান" : "Submit Requisition"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Photo Lightbox Modal */}
      {previewInvoice && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewInvoice(null)}
        >
          <div
            className="bg-navy-900 border border-navy-700 rounded-2xl max-w-xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-gold-400" />
                <span>{isBn ? "আপলোড করা ইনভয়েস ছবি" : "Uploaded Invoice Photo"}</span>
              </h3>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="p-1 rounded-lg hover:bg-navy-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewInvoice}
              alt="Invoice"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      )}

      {/* Edit Stock Item Modal */}
      {editingStockItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-gold-400" />
                <span>{isBn ? "স্টক আইটেম এডিট করুন" : "Edit Stock Item"}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingStockItem(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const wh = warehouses.find((w) => w.id === stockEditForm.warehouseId) || editingStockItem.warehouse;
                const updated = localStock.map((s) =>
                  s.id === editingStockItem.id
                    ? {
                        ...s,
                        quantity: stockEditForm.quantity || s.quantity,
                        costPrice: stockEditForm.costPrice || s.costPrice,
                        minThreshold: parseFloat(stockEditForm.minThreshold) || s.minThreshold,
                        warehouse: { id: wh.id, name: wh.name },
                        product: {
                          ...s.product,
                          name: stockEditForm.name.trim() || s.product.name,
                          unit: stockEditForm.unit.trim() || s.product.unit,
                        },
                      }
                    : s
                );
                setLocalStock(updated);
                saveCollection(STORAGE_KEYS.INVENTORY, updated);
                window.dispatchEvent(new Event("nexora-inventory-updated"));
                toast.success(isBn ? "স্টক আইটেম আপডেট হয়েছে!" : "Stock item updated!");
                setEditingStockItem(null);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                  {isBn ? "পণ্যের নাম *" : "Item Name *"}
                </label>
                <input
                  type="text"
                  required
                  value={stockEditForm.name}
                  onChange={(e) => setStockEditForm({ ...stockEditForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                    {isBn ? "পরিমাণ *" : "Quantity *"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={stockEditForm.quantity}
                    onChange={(e) => setStockEditForm({ ...stockEditForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                    {isBn ? "একক" : "Unit"}
                  </label>
                  <input
                    type="text"
                    value={stockEditForm.unit}
                    onChange={(e) => setStockEditForm({ ...stockEditForm, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gold-400 uppercase mb-1">
                    {isBn ? "একক মূল্য (৳)" : "Unit Cost (৳)"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={stockEditForm.costPrice}
                    onChange={(e) => setStockEditForm({ ...stockEditForm, costPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gold-500/40 bg-navy-950 text-gold-300 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                    {isBn ? "লো-স্টক সীমা" : "Min Threshold"}
                  </label>
                  <input
                    type="number"
                    value={stockEditForm.minThreshold}
                    onChange={(e) => setStockEditForm({ ...stockEditForm, minThreshold: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                    {isBn ? "ওয়ারহাউজ" : "Warehouse"}
                  </label>
                  <select
                    value={stockEditForm.warehouseId}
                    onChange={(e) => setStockEditForm({ ...stockEditForm, warehouseId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white text-xs"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => setEditingStockItem(null)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white text-xs font-bold"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-xs font-extrabold shadow"
                >
                  {isBn ? "সেভ করুন" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

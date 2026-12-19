"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import Decimal from "decimal.js";
import toast from "react-hot-toast";
import {
  Search,
  Barcode,
  ShoppingBag,
  CreditCard,
  Banknote,
  Smartphone,
  Trash2,
  Plus,
  Minus,
  Printer,
  Sparkles,
  UtensilsCrossed,
  Clock,
  ArrowLeft,
  X,
  UserCheck,
  CheckCircle2,
  Percent,
  PauseCircle,
  PlayCircle,
  ChefHat,
  Volume2,
  VolumeX,
  ChevronDown,
  Receipt,
  RotateCcw,
  Check,
  ExternalLink,
} from "lucide-react";
import { OrderType, PaymentMethod } from "@nexora/shared";
import { api } from "@/lib/api";
import { formatMoney, cn } from "@/lib/utils";
import { usePosStore } from "@/stores/pos-store";
import { useSyncStore } from "@/stores/sync-store";
import { useAuthStore } from "@/stores/auth-store";
import { getNextOfflineTransactionId } from "@/lib/offline-db";
import { STORAGE_KEYS, isAppFactoryReset, loadCollection, saveCollection, appendOrderToStore, getBusinessProfile, logStaffActivity, type StoredOrder } from "@/lib/local-store";
import { kickCashDrawer } from "@/lib/cash-drawer";
import { deductRecipeInventoryOnSale } from "@/lib/recipe-deduction";
import { ReceiptModal, type ReceiptPayload } from "@/components/pos/receipt-modal";
import {
  KotPrintModal,
  dispatchKotToKitchens,
  stationFromCategory,
  detectKitchenStation,
  type KotPayload,
  type KitchenStationId,
} from "@/components/pos/kot-print-modal";
import {
  CashSessionModal,
  type CashSessionData,
  SHIFT_CONFIG,
} from "@/components/pos/cash-session-modal";

interface PosProduct {
  id: string;
  name: string;
  namebn?: string;
  sku?: string;
  barcode?: string;
  basePrice: string;
  taxRate: string;
  stock?: number;
  imageUrl?: string;
  category?: { id: string; name: string; color?: string; icon?: string; station?: KitchenStationId };
}

interface CustomerOption {
  id: string;
  name: string;
  phone: string;
  tier: "PLATINUM" | "GOLD" | "SILVER" | "BRONZE" | "WALK_IN";
  points: number;
}

interface OpenBillTicket {
  id: string;
  orderNumber: string;
  tableId: string;
  customerName: string;
  orderType: OrderType;
  items: Array<{
    id: string;
    productId: string;
    name: string;
    sku?: string;
    unitPrice: string;
    quantity: number;
    total: string;
    taxRate?: string;
  }>;
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  kotSentAt: string;
  status: "KITCHEN_PREPARING" | "READY_TO_SERVE" | "GUEST_DINING";
}

interface HeldOrder {
  id: string;
  time: string;
  customerName: string;
  tableId?: string;
  items: any[];
  total: string;
}

const LUXURY_CATALOG: PosProduct[] = [
  {
    id: "prod-1",
    name: "Signature Caramel Macchiato",
    namebn: "ক্যারামেল মাকিয়াটো",
    sku: "BEV-MAC-01",
    barcode: "8901234001",
    basePrice: "340",
    taxRate: "5",
    stock: 45,
    imageUrl: "https://images.unsplash.com/photo-1541167760496-1628856ab772?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-1", name: "Coffee & Espresso", color: "#d4af37" },
  },
  {
    id: "prod-2",
    name: "Artisan Iced Spanish Latte",
    namebn: "স্প্যানিশ আইসড লাতে",
    sku: "BEV-SPN-02",
    barcode: "8901234002",
    basePrice: "380",
    taxRate: "5",
    stock: 60,
    imageUrl: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-1", name: "Coffee & Espresso", color: "#d4af37" },
  },
  {
    id: "prod-3",
    name: "Single Origin Cold Brew",
    namebn: "কোল্ড ব্রু কফি",
    sku: "BEV-CLD-03",
    barcode: "8901234003",
    basePrice: "290",
    taxRate: "5",
    stock: 32,
    imageUrl: "https://images.unsplash.com/photo-1517256064527-09c73fc73e38?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-1", name: "Coffee & Espresso", color: "#d4af37" },
  },
  {
    id: "prod-4",
    name: "Matcha Green Tea Latte",
    namebn: "মাচ্চা গ্রিন টি লাতে",
    sku: "BEV-MTC-04",
    barcode: "8901234004",
    basePrice: "360",
    taxRate: "5",
    stock: 24,
    imageUrl: "https://images.unsplash.com/photo-1536256263959-770b48d82b0a?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-1", name: "Coffee & Espresso", color: "#d4af37" },
  },
  {
    id: "prod-5",
    name: "French Butter Croissant",
    namebn: "বাটার ক্রোয়াসাঁ",
    sku: "BAK-CRS-01",
    barcode: "8901234005",
    basePrice: "190",
    taxRate: "0",
    stock: 28,
    imageUrl: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-2", name: "Bakery & Desserts", color: "#f59e0b" },
  },
  {
    id: "prod-6",
    name: "New York Truffle Cheesecake",
    namebn: "ট্রাফল চিজকেক",
    sku: "BAK-CHK-02",
    barcode: "8901234006",
    basePrice: "420",
    taxRate: "5",
    stock: 16,
    imageUrl: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-2", name: "Bakery & Desserts", color: "#f59e0b" },
  },
  {
    id: "prod-7",
    name: "Belgian Molten Lava Cake",
    namebn: "চকলেট লাভা কেক",
    sku: "BAK-LAV-03",
    barcode: "8901234007",
    basePrice: "380",
    taxRate: "5",
    stock: 18,
    imageUrl: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-2", name: "Bakery & Desserts", color: "#f59e0b" },
  },
  {
    id: "prod-8",
    name: "Prime Angus Beef Ribeye (250g)",
    namebn: "অ্যাঙ্গাস বিফ রিবআই স্টেক",
    sku: "KIT-RIB-01",
    barcode: "8901234008",
    basePrice: "1650",
    taxRate: "10",
    stock: 22,
    imageUrl: "https://images.unsplash.com/photo-1558030006-450675393462?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-3", name: "Grills & Steaks", color: "#ef4444" },
  },
  {
    id: "prod-9",
    name: "Grilled Norwegian Salmon",
    namebn: "নরওয়েজিয়ান সালমন ফিলে",
    sku: "KIT-SLM-02",
    barcode: "8901234009",
    basePrice: "1550",
    taxRate: "10",
    stock: 14,
    imageUrl: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-3", name: "Grills & Steaks", color: "#ef4444" },
  },
  {
    id: "prod-10",
    name: "Smoked Chicken Ciabatta Panini",
    namebn: "স্মোকড চিকেন পানিনি",
    sku: "KIT-PAN-03",
    barcode: "8901234010",
    basePrice: "480",
    taxRate: "5",
    stock: 35,
    imageUrl: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-4", name: "Mains & Bowls", color: "#10b981" },
  },
  {
    id: "prod-11",
    name: "Truffle Parmesan Gourmet Fries",
    namebn: "ট্রাফল ফ্রাইজ",
    sku: "KIT-FRS-04",
    barcode: "8901234011",
    basePrice: "290",
    taxRate: "5",
    stock: 50,
    imageUrl: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&auto=format&fit=crop&q=80",
    category: { id: "cat-4", name: "Mains & Bowls", color: "#10b981" },
  },
  {
    id: "prod-12",
    name: "Caesar Salad with Grilled Prawns",
    namebn: "সিজার প্রন সালাদ",
    sku: "KIT-SAL-05",
    barcode: "8901234012",
    basePrice: "520",
    taxRate: "5",
    stock: 26,
    category: { id: "cat-4", name: "Mains & Bowls", color: "#10b981" },
  },
  {
    id: "prod-13",
    name: "Wood-Fired Margherita Pizza",
    namebn: "মার্গারিটা পিৎজা (১২ ইঞ্চি)",
    sku: "KIT-PIZ-06",
    barcode: "8901234013",
    basePrice: "790",
    taxRate: "10",
    stock: 30,
    category: { id: "cat-4", name: "Mains & Bowls", color: "#10b981" },
  },
  {
    id: "prod-14",
    name: "Dragonfruit Passion Smoothie",
    namebn: "ড্রাগনফ্রুট স্মুদি",
    sku: "BEV-SMT-05",
    barcode: "8901234014",
    basePrice: "340",
    taxRate: "5",
    stock: 40,
    category: { id: "cat-1", name: "Coffee & Espresso", color: "#d4af37" },
  },
];

const INITIAL_OPEN_BILLS: OpenBillTicket[] = [
  {
    id: "bill-1",
    orderNumber: "NX-8821",
    tableId: "T-02",
    customerName: "Mahfuz Rahman (VIP)",
    orderType: OrderType.DINE_IN,
    items: [
      {
        id: "item-init-1",
        productId: "prod-8",
        name: "Prime Angus Beef Ribeye (250g)",
        unitPrice: "1650.00",
        quantity: 1,
        total: "1650.00",
      },
      {
        id: "item-init-2",
        productId: "prod-1",
        name: "Signature Caramel Macchiato",
        unitPrice: "340.00",
        quantity: 2,
        total: "680.00",
      },
    ],
    subtotal: "2330.00",
    discount: "0.00",
    tax: "116.50",
    total: "2446.50",
    kotSentAt: "12:35 PM",
    status: "GUEST_DINING",
  },
  {
    id: "bill-2",
    orderNumber: "NX-8822",
    tableId: "T-06",
    customerName: "Walk-in Guest",
    orderType: OrderType.DINE_IN,
    items: [
      {
        id: "item-init-3",
        productId: "prod-10",
        name: "Smoked Chicken Ciabatta Panini",
        unitPrice: "480.00",
        quantity: 2,
        total: "960.00",
      },
      {
        id: "item-init-4",
        productId: "prod-11",
        name: "Truffle Parmesan Gourmet Fries",
        unitPrice: "290.00",
        quantity: 1,
        total: "290.00",
      },
    ],
    subtotal: "1250.00",
    discount: "0.00",
    tax: "62.50",
    total: "1312.50",
    kotSentAt: "12:48 PM",
    status: "KITCHEN_PREPARING",
  },
];

const DEMO_CUSTOMERS: CustomerOption[] = [
  { id: "c-0", name: "Walk-in Guest", phone: "General", tier: "WALK_IN", points: 0 },
  { id: "c-1", name: "Arif Rahman", phone: "+880 1711-000001", tier: "PLATINUM", points: 2450 },
  { id: "c-2", name: "Sadia Ahmed", phone: "+880 1712-443322", tier: "GOLD", points: 1280 },
  { id: "c-3", name: "Tanvir Hasan", phone: "+880 1713-998877", tier: "SILVER", points: 640 },
  { id: "c-4", name: "Farhana Chowdhury", phone: "+880 1714-223344", tier: "BRONZE", points: 210 },
];

const AVAILABLE_TABLES = [
  "T-01", "T-02", "T-03", "T-04", "T-05", "T-06", "T-07", "T-08", "VIP-1", "VIP-2", "Patio-1", "Patio-2"
];

function playChirpTone(type: "add" | "success" | "remove") {
  try {
    if (typeof window === "undefined") return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "add") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(659.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } else if (type === "success") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } else if (type === "remove") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(220, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.09);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    }
  } catch {}
}

export default function PosTerminalPage() {
  const { language, user } = useAuthStore();
  const isBn = language === "bn";

  const searchInputRef = useRef<HTMLInputElement>(null);
  // Maps productId → resolved KitchenStationId (populated at add-to-cart time using category)
  const productStationMap = useRef<Map<string, KitchenStationId>>(new Map());

  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileView, setMobileView] = useState<"menu" | "cart">("menu");

  // Modals & Panels
  const [showCheckout, setShowCheckout] = useState(false);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [showOpenBillsModal, setShowOpenBillsModal] = useState(false);

  // Selected Customer & Table
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption>(DEMO_CUSTOMERS[0]);
  const [posCustomers, setPosCustomers] = useState<CustomerOption[]>([DEMO_CUSTOMERS[0]]);
  const [selectedTable, setSelectedTable] = useState<string>("T-04");

  // Held Orders Parked state
  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>([]);

  // Open / Running Bills for dine-in tables
  const [openBills, setOpenBills] = useState<OpenBillTicket[]>([]);
  const [payingBill, setPayingBill] = useState<OpenBillTicket | null>(null);

  useEffect(() => {
    setOpenBills(loadCollection<OpenBillTicket>(STORAGE_KEYS.OPEN_BILLS, INITIAL_OPEN_BILLS));
    const savedCustomers = loadCollection<any>(STORAGE_KEYS.CUSTOMERS, []);
    if (isAppFactoryReset() || localStorage.getItem(STORAGE_KEYS.CUSTOMERS) !== null) {
      setPosCustomers([
        DEMO_CUSTOMERS[0],
        ...savedCustomers.map((c: any) => ({
          id: c.id,
          name: c.name,
          phone: c.phone || "",
          points: c.loyaltyPoints || 0,
          tier: c.tier || "STANDARD",
        })),
      ]);
    } else {
      setPosCustomers(DEMO_CUSTOMERS);
    }
  }, []);
  const [activeKot, setActiveKot] = useState<KotPayload | null>(null);

  // Payment states
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [tendered, setTendered] = useState("");
  const [trxId, setTrxId] = useState("");
  const [receipt, setReceipt] = useState<ReceiptPayload | null>(null);

  // Cash Drawer & Shift Session State
  const [cashSession, setCashSession] = useState<CashSessionData | null>(null);
  const [showCashSessionModal, setShowCashSessionModal] = useState(false);

  // Load existing active cash session from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("nexora_pos_cash_session");
      if (saved) {
        const parsed = JSON.parse(saved) as CashSessionData;
        if (parsed.status === "OPEN") {
          setCashSession(parsed);
          return;
        }
      }
      setShowCashSessionModal(true);
    } catch {
      setShowCashSessionModal(true);
    }
  }, []);

  const {
    items,
    orderType,
    discountType,
    discountValue,
    totals,
    addItem,
    updateQuantity,
    removeItem,
    setOrderType,
    setDiscount,
    clearCart,
  } = usePosStore();

  const { queueOfflineOrder, syncNow } = useSyncStore();

  const { data: apiProducts } = useQuery({
    queryKey: ["pos-products"],
    queryFn: async () => {
      try {
        const { data } = await api.get<{ success: boolean; data: PosProduct[] }>("/api/v1/products", {
          params: { limit: 100 },
        });
        return data.data;
      } catch {
        return LUXURY_CATALOG;
      }
    },
    retry: false,
  });

  const [localProducts, setLocalProducts] = useState<PosProduct[]>([]);
  const [hasCustomProductsKey, setHasCustomProductsKey] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      if (saved !== null) {
        setHasCustomProductsKey(true);
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setLocalProducts(
            parsed.map((p: any) => ({
              id: p.id,
              name: p.name,
              namebn: p.namebn,
              sku: p.sku,
              barcode: p.barcode,
              basePrice: p.basePrice,
              taxRate: p.taxRate || "5",
              stock: p.stock,
              imageUrl: p.imageUrl,
              category: p.category,
            }))
          );
        }
      } else if (isAppFactoryReset()) {
        setHasCustomProductsKey(true);
        setLocalProducts([]);
      }
    } catch {}
  }, []);

  const products = useMemo(() => {
    const list =
      hasCustomProductsKey
        ? localProducts
        : localProducts.length > 0
        ? localProducts
        : apiProducts && apiProducts.length > 0
        ? apiProducts
        : LUXURY_CATALOG;
    for (const p of list) {
      const st = p.category?.station ?? stationFromCategory(p.category?.name) ?? detectKitchenStation(p.name, p.sku);
      productStationMap.current.set(p.id, st);
    }
    return list;
  }, [localProducts, apiProducts, hasCustomProductsKey]);

  const categories = useMemo(() => {
    const map = new Map<string, { id: string; name: string; color?: string }>();
    for (const p of products) {
      if (p.category) map.set(p.category.id, p.category);
    }
    return Array.from(map.values());
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== "ALL" && p.category?.id !== selectedCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.namebn && p.namebn.includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [products, selectedCat, search]);

  const totalOpenBillsAmount = useMemo(() => {
    return openBills.reduce((acc, b) => acc + (Number(b.total) || 0), 0);
  }, [openBills]);

  const handleAddItem = (p: PosProduct) => {
    try {
      // Resolve station: explicit category station > category name > item name/SKU keywords
      const station: KitchenStationId =
        p.category?.station ?? stationFromCategory(p.category?.name) ?? detectKitchenStation(p.name, p.sku);
      productStationMap.current.set(p.id, station);

      addItem({
        productId: p.id,
        name: p.name,
        sku: p.sku,
        unitPrice: p.basePrice,
        taxRate: p.taxRate,
      });
      if (soundEnabled) playChirpTone("add");
      toast.success(isBn ? `${p.name} যোগ করা হয়েছে` : `Added ${p.name}`);
    } catch (err) {
      console.error("handleAddItem error:", err);
    }
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const q = search.trim().toLowerCase();
    if (!q) return;

    const exact = products.find(
      (p) =>
        p.barcode?.toLowerCase() === q ||
        p.sku?.toLowerCase() === q ||
        p.name.toLowerCase() === q
    );

    if (exact) {
      handleAddItem(exact);
      setSearch("");
    } else {
      toast.error(isBn ? "বারকোডে কোনো পণ্য পাওয়া যায়নি" : "No item found for this barcode");
    }
  };

  // Determine current active total depending on whether settling an open bill or active cart
  const currentSettlementTotal = payingBill ? payingBill.total : totals.total;

  const changeAmount = useMemo(() => {
    if (paymentMethod !== PaymentMethod.CASH || !tendered) return "0.00";
    try {
      const diff = new Decimal(tendered).minus(new Decimal(currentSettlementTotal || "0"));
      return diff.gt(0) ? diff.toFixed(2) : "0.00";
    } catch {
      return "0.00";
    }
  }, [paymentMethod, tendered, currentSettlementTotal]);

  // Hold current cart
  const handleHoldOrder = () => {
    if (items.length === 0) {
      toast.error(isBn ? "অর্ডার ঝুড়ি খালি" : "Cart is empty");
      return;
    }
    const newHold: HeldOrder = {
      id: `hold-${Date.now()}`,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      customerName: selectedCustomer.name,
      tableId: orderType === OrderType.DINE_IN ? selectedTable : undefined,
      items: [...items],
      total: totals.total,
    };
    setHeldOrders((prev) => [newHold, ...prev]);
    clearCart();
    toast.success(
      isBn ? `অর্ডার পার্ক করা হয়েছে (${newHold.items.length} পদ)` : `Order parked (#${newHold.id.slice(-4)})`
    );
  };

  const handleRecallOrder = (hold: HeldOrder) => {
    clearCart();
    for (const it of hold.items) {
      addItem({
        productId: it.productId,
        name: it.name,
        sku: it.sku,
        unitPrice: it.unitPrice,
        taxRate: it.taxRate,
      });
    }
    if (hold.tableId) setSelectedTable(hold.tableId);
    setHeldOrders((prev) => prev.filter((h) => h.id !== hold.id));
    setShowHoldModal(false);
    toast.success(isBn ? "পার্ক করা অর্ডার রিকল করা হয়েছে" : "Parked order restored");
  };

  // KOT: Send to kitchen and save to Running/Open Bills, then CLEAR cart for next guest!
  const handleSendToKitchen = (openPrintModal = false) => {
    if (items.length === 0) {
      toast.error(isBn ? "কোনো আইটেম নির্বাচন করা হয়নি" : "No items in cart to send KOT");
      return;
    }

    const orderNo = `NX-${Date.now().toString().slice(-4)}`;
    const kotNo = `KOT-${Date.now().toString().slice(-4)}`;
    const tableTitle = orderType === OrderType.DINE_IN ? selectedTable : "Counter / Takeaway";
    const issuedTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const newOpenBill: OpenBillTicket = {
      id: `bill-${Date.now()}`,
      orderNumber: orderNo,
      tableId: tableTitle,
      customerName: selectedCustomer.name,
      orderType: orderType,
      items: items.map((i) => ({
        id: i.id,
        productId: i.productId,
        name: i.name,
        sku: i.sku,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        total: i.total,
        taxRate: i.taxAmount,
      })),
      subtotal: totals.subtotal,
      discount: totals.discountAmount,
      tax: totals.taxAmount,
      total: totals.total,
      kotSentAt: issuedTime,
      status: "KITCHEN_PREPARING",
    };

    const kotPayload: KotPayload = {
      kotNumber: kotNo,
      orderNumber: orderNo,
      tableOrType: tableTitle,
      orderType: orderType,
      customerName: selectedCustomer.name,
      issuedAt: issuedTime,
      items: items.map((i) => ({
        id: i.id,
        name: i.name,
        sku: i.sku,
        qty: i.quantity,
        station: productStationMap.current.get(i.productId),
      })),
    };

    // Save into Open Bills
    setOpenBills((prev) => {
      const updated = [newOpenBill, ...prev];
      saveCollection(STORAGE_KEYS.OPEN_BILLS, updated);
      return updated;
    });

    // Dispatch to Kitchen Stations (KDS / BDS)
    const dispatches = dispatchKotToKitchens(kotPayload, false);
    const stationList = dispatches.map((d) => d.station.label).join(", ");
    logStaffActivity({
      action: "KOT_SENT",
      details: `Sent KOT ${kotNo} (${tableTitle}) → ${stationList}`,
    });

    // Audio & Toast
    if (soundEnabled) playChirpTone("success");
    toast.success(
      isBn
        ? `KOT রাউট করা হয়েছে: ${stationList} (${tableTitle})`
        : `KOT routed to ${stationList} (${tableTitle})`,
      { duration: 4500 }
    );

    if (openPrintModal) {
      setActiveKot(kotPayload);
    }

    // Clear the cart so the cashier is ready for the next customer!
    clearCart();
  };

  // Resume an open bill back into the cart (e.g. guest wants to add another coffee/dessert)
  const handleResumeOpenBill = (bill: OpenBillTicket) => {
    clearCart();
    for (const it of bill.items) {
      addItem({
        productId: it.productId,
        name: it.name,
        sku: it.sku,
        unitPrice: it.unitPrice,
      });
    }
    if (bill.tableId && bill.tableId.startsWith("T-")) {
      setSelectedTable(bill.tableId);
    }
    setOrderType(bill.orderType);
    // Remove from open bills so it can be re-saved or settled
    setOpenBills((prev) => {
      const updated = prev.filter((b) => b.id !== bill.id);
      saveCollection(STORAGE_KEYS.OPEN_BILLS, updated);
      return updated;
    });
    setShowOpenBillsModal(false);
    toast.success(
      isBn
        ? `${bill.tableId}-এর অর্ডার কার্টে লোড হয়েছে। নতুন আইটেম যোগ করে KOT পাঠাতে পারেন।`
        : `Loaded ${bill.tableId} to cart. You can add items or charge.`
    );
  };

  // Direct settlement of an open bill (e.g. Guest asks for bill at the end of meal)
  const handleStartPayOpenBill = (bill: OpenBillTicket) => {
    setPayingBill(bill);
    setTendered(bill.total);
    setShowOpenBillsModal(false);
    setShowCheckout(true);
  };

  // Complete Payment & Final Customer Receipt
  const handleCompleteSale = async () => {
    try {
      // Determine which order is being settled: payingBill OR active items
      const targetItems = payingBill ? payingBill.items : items;
      const targetTotal = payingBill ? payingBill.total : totals.total;
      const targetSubtotal = payingBill ? payingBill.subtotal : totals.subtotal;
      const targetDiscount = payingBill ? payingBill.discount : totals.discountAmount;
      const targetTax = payingBill ? payingBill.tax : totals.taxAmount;
      const targetTable = payingBill ? payingBill.tableId : selectedTable;
      const targetCustomer = payingBill ? payingBill.customerName : selectedCustomer.name;
      const targetOrderType = payingBill ? payingBill.orderType : orderType;

      if (targetItems.length === 0) {
        toast.error(isBn ? "কোনো আইটেম নেই" : "No items to settle");
        return;
      }

      const totalVal = new Decimal(targetTotal || "0");
      const paidAmount = paymentMethod === PaymentMethod.CASH ? (tendered || targetTotal) : targetTotal;

      if (paymentMethod === PaymentMethod.CASH) {
        const tVal = new Decimal(paidAmount || "0");
        if (tVal.lt(totalVal)) {
          toast.error(isBn ? "প্রদত্ত ক্যাশ মোট বিলের চেয়ে কম" : "Tendered cash is less than total due");
          return;
        }
      }

      const currentTrx =
        (paymentMethod === PaymentMethod.BKASH || paymentMethod === PaymentMethod.NAGAD)
          ? (trxId.trim() || `TRX-${Math.random().toString(36).substring(2, 8).toUpperCase()}`)
          : "";

      const now = new Date();
      let orderOfflineId = `LOCAL-${Date.now()}`;
      try {
        const trans = await getNextOfflineTransactionId();
        orderOfflineId = trans.offlineId;
      } catch {}

      const orderNo = payingBill ? payingBill.orderNumber : `NX-${orderOfflineId.slice(-6)}`;

      const storedOrder: StoredOrder = {
        id: orderOfflineId,
        orderNumber: orderNo,
        type: targetOrderType,
        tableNumber: targetOrderType === OrderType.DINE_IN ? targetTable : targetOrderType,
        status: "COMPLETED",
        subtotal: targetSubtotal,
        discountAmount: targetDiscount,
        taxAmount: targetTax,
        total: targetTotal,
        paidAmount,
        createdAt: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        createdAtIso: now.toISOString(),
        cashierName: cashSession?.cashierName || user?.name || user?.email || "Cashier",
        items: targetItems.map((i, idx) => ({
          id: `${orderOfflineId}-i-${idx}`,
          quantity: String(i.quantity),
          unitPrice: String(i.unitPrice),
          total: String(i.total),
          product: { name: i.name },
        })),
        payments: [
          {
            id: `${orderOfflineId}-p-1`,
            method: paymentMethod,
            amount: targetTotal,
            status: "COMPLETED",
          },
        ],
      };
      appendOrderToStore(storedOrder);
      logStaffActivity({
        action: "POS_SALE",
        details: `Order #${orderNo} (${targetOrderType}) • ${targetItems.length} items via ${paymentMethod}`,
        amount: targetTotal,
      });

      try {
        await queueOfflineOrder({
          offlineId: orderOfflineId,
          orderNumber: orderNo,
          type: targetOrderType,
          items: targetItems.map((i) => ({
            productId: i.productId,
            name: i.name,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            total: i.total,
          })),
          subtotal: targetSubtotal,
          discount: targetDiscount,
          tax: targetTax,
          total: targetTotal,
          paymentMethod,
          paidAmount,
          changeAmount,
        });
        void syncNow();
      } catch (queueErr) {
        console.warn("Queue offline order notice:", queueErr);
      }

      if (soundEnabled) playChirpTone("success");

      const bizProfile = getBusinessProfile();
      setReceipt({
        businessName: bizProfile?.name || "NEXORA POS",
        branchName: "Main Branch",
        branchAddress: bizProfile?.address || "",
        branchPhone: bizProfile?.phone || "",
        orderNumber: orderNo,
        receiptNumber: `RCP-${orderOfflineId.slice(-6)}`,
        orderType: targetOrderType === OrderType.DINE_IN ? `DINE-IN (${targetTable})` : targetOrderType,
        items: targetItems.map((i) => ({
          name: i.name,
          qty: i.quantity,
          unitPrice: i.unitPrice,
          total: i.total,
        })),
        subtotal: targetSubtotal,
        discount: targetDiscount,
        tax: targetTax,
        total: targetTotal,
        paid: paidAmount,
        change: changeAmount,
        method: `${paymentMethod}${currentTrx ? ` [TrxID: ${currentTrx}]` : ""}`,
        issuedAt: now.toISOString(),
      });

      // Auto-deduct recipe ingredients (g / ml / pcs) from Inventory & record usage costing
      deductRecipeInventoryOnSale(
        orderNo,
        targetItems.map((it) => ({
          productId: it.productId,
          name: it.name,
          quantity: Number(it.quantity) || 1,
        }))
      );

      // If we were paying an open bill, remove it from openBills!
      if (payingBill) {
        setOpenBills((prev) => {
          const updated = prev.filter((b) => b.id !== payingBill.id);
          saveCollection(STORAGE_KEYS.OPEN_BILLS, updated);
          return updated;
        });
        setPayingBill(null);
      } else {
        clearCart();
      }

      // Track into active shift cash session
      const saleAmt = parseFloat(targetTotal) || 0;
      setCashSession((prev) => {
        if (!prev) return null;
        const isCash = paymentMethod === PaymentMethod.CASH;
        const updated: CashSessionData = {
          ...prev,
          cashSales: isCash ? prev.cashSales + saleAmt : prev.cashSales,
          digitalSales: !isCash ? prev.digitalSales + saleAmt : prev.digitalSales,
        };
        try {
          localStorage.setItem("nexora_pos_cash_session", JSON.stringify(updated));
        } catch {}
        return updated;
      });

      toast.success(
        isBn
          ? `পেমেন্ট সম্পন্ন হয়েছে (${paymentMethod}) — ${formatMoney(targetTotal)}`
          : `Payment Received (${paymentMethod}) — ${formatMoney(targetTotal)}`
      );

      // Auto-open Cash Drawer on payment completion if enabled in Hardware Settings
      kickCashDrawer(paymentMethod === PaymentMethod.CASH ? "CASH_PAYMENT" : "PAYMENT").then((res) => {
        if (res.kicked) {
          toast.success(isBn ? "ক্যাশ ড্রয়ার খোলা হয়েছে!" : "Cash Drawer Opened!", {
            icon: "💵",
            duration: 3000,
          });
        }
      });

      setTendered("");
      setTrxId("");
      setShowCheckout(false);
    } catch (err: any) {
      console.error("Complete sale error:", err);
      toast.error(err?.message || "Failed to process sale");
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-navy-950 text-white select-none lg:overflow-hidden font-sans">
      {/* Mobile View Switcher (Menu vs Cart/Checkout) */}
      <div className="lg:hidden sticky top-0 z-30 flex items-center gap-2 p-2.5 bg-navy-900 border-b border-navy-800">
        <button
          type="button"
          onClick={() => setMobileView("menu")}
          className={cn(
            "flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5",
            mobileView === "menu"
              ? "bg-gold-500 text-navy-950 shadow"
              : "bg-navy-800 text-slate-300"
          )}
        >
          <UtensilsCrossed className="w-3.5 h-3.5" />
          <span>{isBn ? "মেনু ও আইটেম" : "Menu & Items"}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileView("cart")}
          className={cn(
            "flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5",
            mobileView === "cart"
              ? "bg-emerald-500 text-navy-950 shadow"
              : "bg-navy-800 text-slate-300"
          )}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>
            {isBn ? "অর্ডার / বিল" : "Order & Pay"} ({items.length}) • ৳{totals.total}
          </span>
        </button>
      </div>

      {/* LEFT: Catalog, Search, Categories */}
      <div
        className={cn(
          "flex-1 min-w-0 flex-col lg:overflow-hidden p-3 md:p-4 gap-3 bg-navy-950",
          mobileView === "menu" ? "flex" : "hidden lg:flex"
        )}
      >
        {/* Top Command Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-navy-900/90 backdrop-blur-md p-3 rounded-2xl border border-navy-700/80 shadow-xl">
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="px-3 py-2 rounded-xl bg-navy-800 hover:bg-navy-750 border border-navy-700 text-xs font-bold text-slate-300 flex items-center gap-1.5 transition-all shadow-sm hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isBn ? "ড্যাশবোর্ড" : "Dashboard"}</span>
            </Link>

            {/* OPEN BILLS / RUNNING TABLES BUTTON */}
            <button
              type="button"
              onClick={() => setShowOpenBillsModal(true)}
              className={cn(
                "relative px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-md",
                openBills.length > 0
                  ? "bg-gold-500/20 hover:bg-gold-500/30 border border-gold-500/50 text-gold-400"
                  : "bg-navy-800 hover:bg-navy-750 border border-navy-700 text-slate-400"
              )}
            >
              <UtensilsCrossed className="w-4 h-4 text-gold-400" />
              <span>
                {isBn ? "চলতি টেবিল বিল" : "Open Bills"} ({openBills.length})
              </span>
              {openBills.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-gold-500 text-navy-950 font-black text-[10px]">
                  {formatMoney(totalOpenBillsAmount)}
                </span>
              )}
              {openBills.length > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>

            {/* CASH SESSION / SHIFT BADGE BUTTON */}
            {cashSession ? (
              <button
                type="button"
                onClick={() => setShowCashSessionModal(true)}
                className="px-3 py-2 rounded-xl bg-navy-800 hover:bg-navy-750 border border-navy-700 text-xs font-bold flex items-center gap-2 transition-all shadow-sm hover:border-gold-500/50"
                title={isBn ? "ক্যাশ ড্রয়ার ও শিফট হিসাব দেখুন" : "View Shift Cash Drawer"}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-gold-400 font-black">
                  {isBn
                    ? SHIFT_CONFIG[cashSession.shiftName].bn
                    : SHIFT_CONFIG[cashSession.shiftName].en}
                </span>
                <span className="text-slate-500">|</span>
                <span className="text-slate-300 font-mono text-[11px]">
                  {isBn ? "শুরু:" : "Float:"} ৳{cashSession.openingFloat.toLocaleString()}
                </span>
                <span className="text-slate-500">|</span>
                <span className="text-emerald-400 font-mono text-[11px] font-bold">
                  {isBn ? "ক্যাশ:" : "Cash:"} ৳{cashSession.cashSales.toLocaleString()}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowCashSessionModal(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-400 text-xs font-black flex items-center gap-1.5 transition-all shadow-md animate-pulse"
                title="Set opening cash float"
              >
                <Banknote className="w-4 h-4 text-amber-400" />
                <span>{isBn ? "ওপেনিং ক্যাশ সেট করুন" : "Set Opening Cash"}</span>
              </button>
            )}

            {/* Open Cash Drawer Button */}
            <button
              type="button"
              onClick={async () => {
                const res = await kickCashDrawer("POS_OPEN");
                toast.success(
                  res.hardwareSent
                    ? isBn ? "ক্যাশ ড্রয়ার খোলা হয়েছে! (Hardware)" : "Cash Drawer Opened! (Hardware)"
                    : isBn ? "ক্যাশ ড্রয়ার খোলা হয়েছে!" : "Cash Drawer Opened!",
                  { icon: "💵" }
                );
              }}
              className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400 text-xs font-bold flex items-center gap-1.5 transition-all"
              title={isBn ? "ক্যাশ ড্রয়ার খুলুন" : "Open Cash Drawer"}
            >
              <Banknote className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isBn ? "ড্রয়ার" : "Drawer"}</span>
            </button>

            {/* Audio Toggle */}
            <button
              type="button"
              onClick={() => {
                setSoundEnabled(!soundEnabled);
                toast.success(soundEnabled ? "Audio Muted" : "POS Sound Enabled");
              }}
              className="p-2 rounded-xl bg-navy-800 hover:bg-navy-700 border border-navy-700 text-slate-400 hover:text-gold-400 transition-all"
              title={soundEnabled ? "Mute beep" : "Unmute beep"}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-gold-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>

          {/* Barcode & Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder={isBn ? "পণ্য বা বারকোড স্ক্যান করুন (Enter)..." : "Scan barcode or search menu (Enter)..."}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-navy-700 bg-navy-950/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500 transition-all font-medium"
            />
            <Barcode className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
          </div>

          {/* Dining / Order Type Selector */}
          <div className="flex rounded-xl bg-navy-950/80 border border-navy-800 p-1">
            {[OrderType.DINE_IN, OrderType.TAKEAWAY, OrderType.DELIVERY].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setOrderType(t)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                  orderType === t
                    ? "bg-gold-500 text-navy-950 shadow-md font-black"
                    : "text-slate-400 hover:text-white"
                )}
              >
                {t === OrderType.DINE_IN && <UtensilsCrossed className="w-3.5 h-3.5" />}
                {t === OrderType.TAKEAWAY && <ShoppingBag className="w-3.5 h-3.5" />}
                {t === OrderType.DELIVERY && <Clock className="w-3.5 h-3.5" />}
                <span>{t.replace("_", " ")}</span>
              </button>
            ))}
          </div>

          {/* Table Selector (visible in Dine-in mode) */}
          {orderType === OrderType.DINE_IN && (
            <button
              type="button"
              onClick={() => setShowTablePicker(true)}
              className="px-3 py-2 rounded-xl bg-gold-500/10 hover:bg-gold-500/20 border border-gold-500/30 text-gold-400 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span>Table: {selectedTable}</span>
              <ChevronDown className="w-3 h-3 ml-0.5 opacity-70" />
            </button>
          )}
        </div>

        {/* Category Filter Pills Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCat("ALL")}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-sm flex items-center gap-1.5",
              selectedCat === "ALL"
                ? "bg-gold-500 text-navy-950 shadow-gold-500/20 font-black"
                : "bg-navy-900/80 hover:bg-navy-800 text-slate-300 border border-navy-700/80"
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isBn ? "সব মেনু" : "Full Menu"}</span>
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5",
                selectedCat === cat.id
                  ? "bg-gold-500 text-navy-950 shadow-gold-500/20 font-black"
                  : "bg-navy-900/80 hover:bg-navy-800 text-slate-300 border border-navy-700/80"
              )}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: cat.color || "#d4af37" }}
              />
              <span>{cat.name}</span>
            </button>
          ))}

          {/* Quick link to Products & Image Upload */}
          <Link
            href="/products"
            className="px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 transition-all shadow-sm flex items-center gap-1.5 ml-auto"
            title={isBn ? "নতুন পণ্য তৈরি ও ছবি আপলোড করতে যান" : "Add new products & upload photos"}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isBn ? "+ নতুন পণ্য ও ছবি" : "+ Add Product & Photo"}</span>
          </Link>
        </div>

        {/* Product Catalog Grid */}
        <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-4 gap-3 content-start pr-1">
          {filteredProducts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleAddItem(p)}
              className="text-left bg-gradient-to-b from-navy-900 to-navy-900/90 hover:from-navy-850 hover:to-navy-800 rounded-2xl p-3 border border-navy-700/80 hover:border-gold-500/60 shadow-lg hover:shadow-xl hover:shadow-gold-500/10 transition-all flex flex-col justify-between gap-2.5 group active:scale-95 cursor-pointer overflow-hidden"
            >
              <div>
                {/* Product Image Thumbnail */}
                {p.imageUrl ? (
                  <div className="w-full h-24 rounded-xl overflow-hidden mb-2 border border-navy-800 bg-navy-950">
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                ) : (
                  <div className="w-full h-12 rounded-xl bg-navy-950/60 border border-dashed border-navy-800 flex items-center justify-center text-slate-500 mb-2">
                    <UtensilsCrossed className="w-4 h-4 text-gold-500/40" />
                  </div>
                )}

                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[10px] font-mono text-slate-400 bg-navy-950/80 px-1.5 py-0.5 rounded border border-navy-800">
                    {p.sku || "SKU-00"}
                  </span>
                  {p.stock !== undefined && (
                    <span className="text-[10px] text-emerald-400 font-bold">
                      {p.stock} left
                    </span>
                  )}
                </div>
                <p className="font-bold text-sm text-white group-hover:text-gold-400 transition-colors line-clamp-1">
                  {p.name}
                </p>
                {p.namebn && (
                  <p className="text-xs text-slate-400 font-medium line-clamp-1">{p.namebn}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1.5 border-t border-navy-800">
                <span className="text-base font-black text-gold-400">
                  {formatMoney(p.basePrice)}
                </span>
                <div className="w-7 h-7 rounded-lg bg-navy-800 group-hover:bg-gold-500 group-hover:text-navy-950 text-slate-300 flex items-center justify-center transition-all shadow-sm">
                  <Plus className="w-3.5 h-3.5 font-bold" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT: Active Order Cockpit */}
      <aside
        className={cn(
          "w-full lg:w-[420px] flex-1 lg:flex-initial bg-navy-900 border-t lg:border-t-0 lg:border-l border-navy-700/80 flex-col shadow-2xl",
          mobileView === "cart" ? "flex" : "hidden lg:flex"
        )}
      >
        {/* Cart Header */}
        <div className="px-5 py-3.5 border-b border-navy-800 bg-navy-950/60 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-gold-400" />
              <h2 className="font-black text-white text-base">
                {isBn ? "চলতি অর্ডার ড্রাফট" : "Current Order"}
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {items.length} {isBn ? "পদ" : "item(s)"} • {orderType.replace("_", " ")}
              {orderType === OrderType.DINE_IN && ` • Table ${selectedTable}`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* View Open Bills Drawer Button */}
            <button
              type="button"
              onClick={() => setShowOpenBillsModal(true)}
              className="px-2.5 py-1.5 rounded-lg bg-navy-800 hover:bg-gold-500 hover:text-navy-950 text-gold-400 text-xs font-bold border border-navy-700 transition-all flex items-center gap-1.5"
              title="Open Running Bills"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span>{openBills.length}</span>
            </button>

            {/* Hold Order Button */}
            <button
              type="button"
              onClick={handleHoldOrder}
              disabled={items.length === 0}
              className="p-1.5 rounded-lg text-slate-400 hover:text-gold-400 hover:bg-navy-800 transition-all disabled:opacity-30"
              title="Park / Hold Order"
            >
              <PauseCircle className="w-4 h-4" />
            </button>

            {/* Recall Button */}
            {heldOrders.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHoldModal(true)}
                className="px-2 py-1 rounded-lg bg-gold-500/20 text-gold-400 hover:bg-gold-500/30 text-xs font-bold flex items-center gap-1 transition-all"
                title="Recall Parked Orders"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>{heldOrders.length}</span>
              </button>
            )}

            {/* Clear Cart Button */}
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearCart();
                  if (soundEnabled) playChirpTone("remove");
                  toast.success(isBn ? "অর্ডার ঝুড়ি খালি করা হয়েছে" : "Cart cleared");
                }}
                className="text-xs text-red-400 hover:text-red-300 font-semibold flex items-center gap-1 transition-colors p-1"
                title="Empty cart"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Customer Loyalty Strip */}
        <div
          onClick={() => setShowCustomerPicker(true)}
          className="px-5 py-2.5 bg-navy-950/40 border-b border-navy-800/80 flex items-center justify-between text-xs cursor-pointer hover:bg-navy-950/70 transition-all"
        >
          <div className="flex items-center gap-2">
            <UserCheck className="w-3.5 h-3.5 text-gold-400" />
            <div>
              <span className="font-bold text-white">{selectedCustomer.name}</span>
              <span className="text-[10px] text-slate-400 ml-1.5 font-mono">
                {selectedCustomer.phone}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold-500/10 text-gold-400 border border-gold-500/30">
              {selectedCustomer.tier}
            </span>
            <span className="text-slate-400 text-[10px] font-bold">
              {selectedCustomer.points} pts
            </span>
          </div>
        </div>

        {/* Cart Item Rows */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <div className="w-14 h-14 rounded-2xl bg-navy-950 border border-navy-800 flex items-center justify-center text-slate-600 mb-3 shadow-inner">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-400">
                {isBn ? "অর্ডার ঝুড়ি খালি (নতুন অর্ডারের জন্য প্রস্তুত)" : "Cart is Empty (Ready for Next Guest)"}
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-[240px]">
                {isBn
                  ? "নতুন কাস্টমারের অর্ডার নিতে বাঁদিকের মেনু টাচ করুন। KOT পাঠানো পুরোনো বিলগুলো উপরের 'চলতি টেবিল বিল'-এ পাবেন।"
                  : "Tap items on the left to take next order. Sent KOT bills are saved in 'Open Bills'."}
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-navy-950/70 border border-navy-800/80 flex items-center justify-between gap-3 shadow-sm hover:border-navy-700 transition-all"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-white truncate">{item.name}</p>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    {formatMoney(item.unitPrice)} × {item.quantity}
                  </p>
                </div>

                {/* Quantity Stepper */}
                <div className="flex items-center gap-1 bg-navy-900 border border-navy-700/80 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      updateQuantity(item.id, item.quantity - 1);
                      if (soundEnabled) playChirpTone("remove");
                    }}
                    className="w-7 h-7 rounded-md hover:bg-navy-800 text-slate-300 font-bold flex items-center justify-center transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-black text-white">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      updateQuantity(item.id, item.quantity + 1);
                      if (soundEnabled) playChirpTone("add");
                    }}
                    className="w-7 h-7 rounded-md hover:bg-navy-800 text-slate-300 font-bold flex items-center justify-center transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Line Total & Remove */}
                <div className="text-right min-w-[75px]">
                  <p className="font-black text-sm text-gold-400">{formatMoney(item.total)}</p>
                  <button
                    type="button"
                    onClick={() => {
                      removeItem(item.id);
                      if (soundEnabled) playChirpTone("remove");
                    }}
                    className="text-[10px] text-red-400 hover:text-red-300 transition-colors mt-0.5 font-semibold"
                  >
                    {isBn ? "মুছুন" : "Remove"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pricing Summary & Action Cockpit */}
        <div className="p-4 border-t border-navy-800 bg-navy-950/95 space-y-3">
          {/* Discount Preset Chips */}
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
              <Percent className="w-3 h-3 text-gold-400" />
              {isBn ? "ডিসকাউন্ট:" : "Discount:"}
            </span>
            <div className="flex gap-1">
              {["0", "5", "10", "15"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiscount("PERCENT", d)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-bold transition-all",
                    discountValue === d && discountType === "PERCENT"
                      ? "bg-gold-500 text-navy-950 font-black"
                      : "bg-navy-800 text-slate-300 hover:text-white"
                  )}
                >
                  {d === "0" ? "0%" : `${d}%`}
                </button>
              ))}
            </div>
          </div>

          {/* Breakdown Ledger */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>{isBn ? "সাবটোটাল" : "Subtotal"}</span>
              <span className="font-semibold text-slate-200">{formatMoney(totals.subtotal)}</span>
            </div>

            {Number(totals.discountAmount) > 0 && (
              <div className="flex justify-between text-emerald-400 font-bold">
                <span>{isBn ? "ডিসকাউন্ট কর্তন" : "Discount Applied"}</span>
                <span>-{formatMoney(totals.discountAmount)}</span>
              </div>
            )}

            <div className="flex justify-between text-slate-400">
              <span>{isBn ? "ভ্যাট (৫%)" : "Tax / VAT (5%)"}</span>
              <span className="font-semibold text-slate-200">{formatMoney(totals.taxAmount)}</span>
            </div>

            <div className="flex justify-between text-lg font-black text-white pt-2 border-t border-navy-800">
              <span>{isBn ? "সর্বমোট প্রদেয়" : "Net Total Due"}</span>
              <span className="text-gold-400 font-mono text-xl">{formatMoney(totals.total)}</span>
            </div>
          </div>

          {/* Action Row: Send KOT, Print KOT & Direct Charge */}
          <div className="grid grid-cols-4 gap-2 pt-1">
            {/* SEND KOT BUTTON: Clears cart & saves order to Open Bills! */}
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => handleSendToKitchen(false)}
              className="py-3.5 rounded-xl bg-navy-800 hover:bg-gold-500 hover:text-navy-950 text-gold-400 font-bold text-xs border border-navy-700 transition-all flex flex-col items-center justify-center gap-1 disabled:opacity-40 shadow-sm"
              title="Send Kitchen Ticket & Save Table Bill"
            >
              <ChefHat className="w-4 h-4" />
              <span>{isBn ? "KOT পাঠান" : "Send KOT"}</span>
            </button>

            {/* PRINT KOT BUTTON: Prints KOT + Routes to Kitchen Printer & SMS */}
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => handleSendToKitchen(true)}
              className="py-3.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-500 hover:text-white text-emerald-400 font-bold text-xs border border-emerald-500/30 transition-all flex flex-col items-center justify-center gap-1 disabled:opacity-40 shadow-sm"
              title="Print KOT & Route to Matching Kitchen Printer + SMS"
            >
              <Printer className="w-4 h-4" />
              <span>{isBn ? "KOT প্রিন্ট" : "Print KOT"}</span>
            </button>

            {/* Direct Instant Checkout (e.g. Counter Cash Sale) */}
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => {
                setPayingBill(null);
                setTendered(totals.total);
                setShowCheckout(true);
              }}
              className="col-span-2 py-3.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-black text-sm shadow-xl shadow-gold-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed transform active:scale-95 flex items-center justify-center gap-2"
            >
              <Banknote className="w-4 h-4 text-navy-950" />
              <span>{isBn ? `সরাসরি বিল পে — ${formatMoney(totals.total)}` : `Direct Pay ${formatMoney(totals.total)}`}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* MODAL 1: OPEN BILLS & RUNNING TABLES COCKPIT (বিল পরিশোধ ও টেবিল ককপিট) */}
      {showOpenBillsModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <div>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <UtensilsCrossed className="w-5 h-5 text-gold-400" />
                  {isBn ? "চলতি টেবিল বিল ও বকেয়া অর্ডার তালিকা" : "Running Tables & Unpaid Bills"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  যেসব টেবিল বা গেস্টের KOT পাঠানো হয়েছে এবং খাওয়া শেষে বিল পরিশোধ বাকি আছে
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOpenBillsModal(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Total Due Strip */}
            <div className="p-3.5 rounded-2xl bg-navy-950 border border-navy-800 flex items-center justify-between">
              <span className="text-xs uppercase font-bold text-slate-400">
                মোট বকেয়া টেবিল বিল: <strong className="text-white">{openBills.length}টি</strong>
              </span>
              <span className="text-xl font-black text-gold-400 font-mono">
                {formatMoney(totalOpenBillsAmount)} Due
              </span>
            </div>

            {/* Open Bills List */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {openBills.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2 opacity-80" />
                  <p className="font-bold text-white text-sm">কোনো বকেয়া টেবিল নেই!</p>
                  <p className="text-xs text-slate-400 mt-1">সব গেস্টের বিল পরিশোধ সম্পন্ন হয়েছে।</p>
                </div>
              ) : (
                openBills.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl border border-navy-700/80 bg-navy-950/70 hover:border-gold-500/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-gold-500 text-navy-950 font-black text-xs">
                          {b.tableId}
                        </span>
                        <span className="font-bold text-sm text-white">{b.customerName}</span>
                        <span className="text-[11px] font-mono text-slate-400">({b.orderNumber})</span>
                        <span
                          className={cn(
                            "text-[10px] font-bold px-2 py-0.5 rounded-full",
                            b.status === "KITCHEN_PREPARING"
                              ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                              : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          )}
                        >
                          {b.status === "KITCHEN_PREPARING" ? "রান্না চলছে (Kitchen)" : "ডাইনিং করছে (Served)"}
                        </span>
                      </div>

                      {/* Items mini list */}
                      <p className="text-xs text-slate-300 truncate">
                        {b.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                      </p>

                      <p className="text-[11px] text-slate-400 flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3 text-gold-400" /> KOT পাঠানো হয়েছে: {b.kotSentAt}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-navy-800">
                      <span className="text-xl font-black text-gold-400 font-mono">
                        {formatMoney(b.total)}
                      </span>

                      <div className="flex items-center gap-2">
                        {/* Print KOT for running bill */}
                        <button
                          type="button"
                          onClick={() =>
                            setActiveKot({
                              kotNumber: `KOT-${b.orderNumber.replace(/[^0-9]/g, "") || "100"}`,
                              orderNumber: b.orderNumber,
                              tableOrType: b.tableId,
                              orderType: b.orderType,
                              customerName: b.customerName,
                              issuedAt: b.kotSentAt,
                              items: b.items.map((it) => ({
                                id: it.id,
                                name: it.name,
                                sku: it.sku,
                                qty: it.quantity,
                              })),
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-gold-500/15 hover:bg-gold-500 hover:text-navy-950 border border-gold-500/30 text-xs font-bold text-gold-400 transition-all flex items-center gap-1"
                          title="Print KOT Ticket"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{isBn ? "KOT প্রিন্ট" : "Print KOT"}</span>
                        </button>

                        {/* Add more items / Resume order */}
                        <button
                          type="button"
                          onClick={() => handleResumeOpenBill(b)}
                          className="px-3 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-navy-700 text-xs font-bold text-slate-200 transition-all shadow-sm"
                          title="Add additional items to table"
                        >
                          {isBn ? "আইটেম যোগ" : "+ Add Items"}
                        </button>

                        {/* Pay / Settle Bill Button */}
                        <button
                          type="button"
                          onClick={() => handleStartPayOpenBill(b)}
                          className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-all shadow-md flex items-center gap-1.5"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          <span>{isBn ? "বিল নিন" : "Pay Bill"}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Checkout & Payment Modal */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Banknote className="w-5 h-5 text-gold-400" />
                {payingBill
                  ? `${payingBill.tableId} - বিল পরিশোধ ও ক্লিয়ারেন্স`
                  : isBn
                  ? "পেমেন্ট নিষ্পত্তি ও ইনভয়েস"
                  : "Payment Settlement & Checkout"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCheckout(false);
                  setPayingBill(null);
                }}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Total Due Banner */}
            <div className="p-4 rounded-2xl bg-navy-950 border border-navy-800 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase font-bold text-slate-400 block">
                  {isBn ? "মোট প্রদেয় অর্থ" : "Total Bill Amount"}
                </span>
                <span className="text-xs text-gold-400 font-semibold">
                  {payingBill
                    ? `Table: ${payingBill.tableId} (${payingBill.customerName})`
                    : `Customer: ${selectedCustomer.name}`}
                </span>
              </div>
              <span className="text-3xl font-black text-gold-400 font-mono">
                {formatMoney(currentSettlementTotal)}
              </span>
            </div>

            {/* Payment Method Selector Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { method: PaymentMethod.CASH, label: "Cash", icon: Banknote },
                { method: PaymentMethod.CARD, label: "Visa / Card", icon: CreditCard },
                { method: PaymentMethod.BKASH, label: "bKash Direct", icon: Smartphone },
                { method: PaymentMethod.NAGAD, label: "Nagad Sheba", icon: Smartphone },
              ].map(({ method, label, icon: Icon }) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={cn(
                    "py-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-bold transition-all",
                    paymentMethod === method
                      ? "bg-gold-500 border-gold-400 text-navy-950 shadow-lg shadow-gold-500/20 font-black"
                      : "bg-navy-950/70 border-navy-700 text-slate-300 hover:border-gold-500/40"
                  )}
                >
                  <Icon className="w-5 h-5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* CASH Payment Calculations */}
            {paymentMethod === PaymentMethod.CASH && (
              <div className="space-y-3.5 bg-navy-950/70 p-4 rounded-2xl border border-navy-800">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "ক্যাশ গ্রহণ (৳)" : "Cash Tendered (৳)"}
                  </label>
                  <input
                    type="number"
                    value={tendered}
                    onChange={(e) => setTendered(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-navy-700 bg-navy-900 text-xl font-mono font-bold text-white focus:outline-none focus:border-gold-500"
                    placeholder="Enter cash..."
                  />
                </div>

                {/* Quick Cash Chips */}
                <div className="flex gap-2">
                  {[currentSettlementTotal, "500", "1000", "2000", "5000"].map((amt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setTendered(amt)}
                      className="flex-1 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-xs font-bold text-slate-200 border border-navy-700 transition-all"
                    >
                      {idx === 0 ? "Exact" : `৳${amt}`}
                    </button>
                  ))}
                </div>

                {/* Change Due Display */}
                <div className="flex justify-between items-center pt-2 border-t border-navy-800">
                  <span className="text-xs uppercase font-bold text-slate-400">
                    {isBn ? "ফেরতযোগ্য টাকা" : "Change to Customer"}
                  </span>
                  <span className="text-xl font-black font-mono text-emerald-400">
                    {formatMoney(changeAmount)}
                  </span>
                </div>
              </div>
            )}

            {/* MFS (bKash / Nagad) TrxID Prompt */}
            {(paymentMethod === PaymentMethod.BKASH || paymentMethod === PaymentMethod.NAGAD) && (
              <div className="space-y-3 bg-navy-950/70 p-4 rounded-2xl border border-navy-800">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Merchant Hotline: <strong>01711-892011</strong></span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">
                    Dynamic QR Ready
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Transaction ID (TrxID)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 9BK2083FA1"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-900 text-sm font-mono text-white focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>
            )}

            {/* Complete and Print Action */}
            <button
              type="button"
              onClick={handleCompleteSale}
              className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-base shadow-xl shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 transform active:scale-95"
            >
              <Printer className="w-5 h-5" />
              <span>
                {isBn ? "পেমেন্ট নিশ্চিত ও থার্মাল রসিদ প্রিন্ট করুন" : "Confirm Payment & Print Final Receipt"}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* MODAL 3: Table Selection Modal */}
      {showTablePicker && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-navy-800">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-gold-400" />
                Select Dining Table
              </h3>
              <button
                type="button"
                onClick={() => setShowTablePicker(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {AVAILABLE_TABLES.map((table) => {
                const isOccupied = openBills.some((b) => b.tableId === table);
                return (
                  <button
                    key={table}
                    type="button"
                    onClick={() => {
                      setSelectedTable(table);
                      setShowTablePicker(false);
                      toast.success(`Table assigned: ${table}`);
                    }}
                    className={cn(
                      "py-3 rounded-xl border text-xs font-bold transition-all text-center relative",
                      selectedTable === table
                        ? "bg-gold-500 text-navy-950 border-gold-400 shadow-md font-black"
                        : "bg-navy-950/70 border-navy-800 text-slate-300 hover:border-gold-500/50"
                    )}
                  >
                    {table}
                    {isOccupied && (
                      <span className="block text-[9px] text-amber-400 font-extrabold mt-0.5">
                        Occupied
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Customer Picker Modal */}
      {showCustomerPicker && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-navy-800">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-gold-400" />
                Customer Loyalty Profile
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomerPicker(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {posCustomers.map((cust) => (
                <div
                  key={cust.id}
                  onClick={() => {
                    setSelectedCustomer(cust);
                    setShowCustomerPicker(false);
                    toast.success(`Customer set to ${cust.name}`);
                  }}
                  className={cn(
                    "p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between",
                    selectedCustomer.id === cust.id
                      ? "bg-gold-500/10 border-gold-500 text-white"
                      : "bg-navy-950/50 border-navy-800 text-slate-300 hover:border-navy-700"
                  )}
                >
                  <div>
                    <p className="font-bold text-xs text-white">{cust.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{cust.phone}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold-500/20 text-gold-400">
                      {cust.tier}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-0.5">{cust.points} pts</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Parked / Held Orders Modal */}
      {showHoldModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-navy-800">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <PlayCircle className="w-4 h-4 text-gold-400" />
                Recall Parked Order ({heldOrders.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowHoldModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {heldOrders.map((h) => (
                <div
                  key={h.id}
                  className="p-3.5 rounded-xl border border-navy-800 bg-navy-950/60 flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-xs text-white">{h.customerName}</p>
                      {h.tableId && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gold-500/20 text-gold-400 font-bold">
                          {h.tableId}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {h.items.length} items • Held at {h.time}
                    </p>
                    <p className="text-xs font-bold text-gold-400 mt-0.5">
                      ৳{h.total}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRecallOrder(h)}
                    className="px-3 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs transition-all shadow-sm"
                  >
                    Resume
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 6: 58mm / 80mm / A4 Printable Thermal Receipt Modal */}
      {receipt && (
        <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
      )}

      {/* MODAL 7: KOT Print & Kitchen Routing Modal */}
      {activeKot && (
        <KotPrintModal
          kot={activeKot}
          isBn={isBn}
          onClose={() => setActiveKot(null)}
        />
      )}

      {/* MODAL 8: Cash Drawer Opening & Shift Session Modal */}
      {showCashSessionModal && (
        <CashSessionModal
          session={cashSession}
          isBn={isBn}
          defaultCashierName={user?.name || "Cashier 01"}
          onOpenSession={(newSession) => {
            setCashSession(newSession);
            try {
              localStorage.setItem("nexora_pos_cash_session", JSON.stringify(newSession));
            } catch {}
            setShowCashSessionModal(false);
          }}
          onCloseSession={(closed, counted, note) => {
            const closedRecord = {
              ...closed,
              status: "CLOSED" as const,
              closedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              closingCounted: counted,
              difference: counted - (closed.openingFloat + closed.cashSales),
              closingNote: note,
            };
            setCashSession(null);
            try {
              localStorage.removeItem("nexora_pos_cash_session");
              const history = JSON.parse(localStorage.getItem("nexora_closed_sessions") || "[]");
              history.unshift(closedRecord);
              localStorage.setItem("nexora_closed_sessions", JSON.stringify(history.slice(0, 30)));
            } catch {}
            setShowCashSessionModal(false);
          }}
          onDismiss={() => setShowCashSessionModal(false)}
          canDismiss={cashSession !== null}
        />
      )}
    </div>
  );
}

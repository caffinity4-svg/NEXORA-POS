"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  Send,
  ShieldCheck,
  Building2,
  TrendingUp,
  Bot,
  Zap,
  Boxes,
  HelpCircle,
  Lightbulb,
  ArrowRight,
  Flame,
  CheckCircle2,
  DollarSign,
  Coffee,
  ChevronRight,
  Package,
  AlertTriangle,
  Users,
  UserCheck,
  ShoppingBag,
  BarChart3,
  Truck,
  Calendar,
  Clock,
  Percent,
  PieChart,
  ArrowUpRight,
  ArrowDownRight,
  Warehouse,
  Receipt,
  Crown,
  Star,
  FileSpreadsheet,
  UtensilsCrossed,
  Banknote,
  MessageCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { formatMoney, cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { askNexoraAi, getLiveAppSnapshot, type AiLinkAction } from "@/lib/ai-brain";
import Decimal from "decimal.js";

// ═══════════════════════════════════════════════════════════════════════
// ░░░ 1. COMPLETE BUSINESS INTELLIGENCE DATA CONTEXT ░░░
// This is the "brain" — all data the AI advisor can access.
// In production, this would come from API calls. In demo mode, it
// mirrors the exact same data shown across the entire application.
// ═══════════════════════════════════════════════════════════════════════

interface ProductData {
  id: string;
  name: string;
  nameBn: string;
  sku: string;
  category: string;
  categoryBn: string;
  basePrice: string;
  costPrice: string;
  taxRate: string;
  unit: string;
  stock: number;
  isActive: boolean;
  soldToday: number;
  soldThisMonth: number;
  revenueToday: string;
  revenueThisMonth: string;
}

interface StockData {
  productName: string;
  productNameBn: string;
  sku: string;
  quantity: number;
  unit: string;
  costPrice: string;
  minThreshold: number;
  warehouse: string;
  expiryDate?: string;
  dailyConsumption: number;
  daysUntilDepletion: number;
}

interface OrderData {
  id: string;
  orderNumber: string;
  type: string;
  tableNumber: string;
  status: string;
  total: string;
  paidAmount: string;
  time: string;
  cashierName: string;
  itemCount: number;
}

interface CustomerData {
  id: string;
  name: string;
  phone: string;
  tier: string;
  totalSpent: string;
  visitCount: number;
  loyaltyPoints: number;
  lastVisit: string;
}

interface EmployeeData {
  id: string;
  name: string;
  position: string;
  department: string;
  salary: string;
  clockedIn: boolean;
  shiftHours: number;
}

interface SupplierData {
  name: string;
  contact: string;
  phone: string;
  category: string;
  poCount: number;
  paymentTerms: string;
}

interface ExpenseData {
  description: string;
  amount: string;
  method: string;
  status: string;
  date: string;
  category: string;
}

// ═══════════════════════════════════════════════════════════════════════
// COMPLETE BUSINESS DATA — Mirrors every page in the system
// ═══════════════════════════════════════════════════════════════════════

const PRODUCTS_DB: ProductData[] = [
  { id: "p-1", name: "Signature Caramel Macchiato", nameBn: "ক্যারামেল মাকিয়াটো", sku: "BEV-MAC-01", category: "Beverages & Coffee", categoryBn: "কফি ও পানীয়", basePrice: "320.00", costPrice: "68.50", taxRate: "5", unit: "Cup", stock: 45, isActive: true, soldToday: 52, soldThisMonth: 410, revenueToday: "16640.00", revenueThisMonth: "131200.00" },
  { id: "p-2", name: "Artisan Iced Flat White", nameBn: "আইসড ফ্ল্যাট হোয়াইট", sku: "BEV-FLT-02", category: "Beverages & Coffee", categoryBn: "কফি ও পানীয়", basePrice: "280.00", costPrice: "62.00", taxRate: "5", unit: "Cup", stock: 60, isActive: true, soldToday: 38, soldThisMonth: 285, revenueToday: "10640.00", revenueThisMonth: "79800.00" },
  { id: "p-3", name: "Single Origin Cold Brew", nameBn: "কোল্ড ব্রু", sku: "BEV-CLD-03", category: "Beverages & Coffee", categoryBn: "কফি ও পানীয়", basePrice: "290.00", costPrice: "54.00", taxRate: "5", unit: "Bottle", stock: 32, isActive: true, soldToday: 18, soldThisMonth: 142, revenueToday: "5220.00", revenueThisMonth: "41180.00" },
  { id: "p-4", name: "Matcha Latte (Kyoto Grade)", nameBn: "মাচ্চা লাটে", sku: "BEV-MTC-04", category: "Beverages & Coffee", categoryBn: "কফি ও পানীয়", basePrice: "350.00", costPrice: "85.00", taxRate: "5", unit: "Cup", stock: 24, isActive: true, soldToday: 14, soldThisMonth: 98, revenueToday: "4900.00", revenueThisMonth: "34300.00" },
  { id: "p-5", name: "French Butter Croissant", nameBn: "বাটার ক্রোয়াসাঁ", sku: "BAK-CRS-01", category: "Bakery & Desserts", categoryBn: "বেকারি ও ডেজার্ট", basePrice: "190.00", costPrice: "48.00", taxRate: "0", unit: "Pastry", stock: 28, isActive: true, soldToday: 34, soldThisMonth: 260, revenueToday: "6460.00", revenueThisMonth: "49400.00" },
  { id: "p-6", name: "New York Truffle Cheesecake", nameBn: "ট্রাফল চিজকেক", sku: "BAK-CHK-02", category: "Bakery & Desserts", categoryBn: "বেকারি ও ডেজার্ট", basePrice: "420.00", costPrice: "115.00", taxRate: "5", unit: "Slice", stock: 16, isActive: true, soldToday: 12, soldThisMonth: 88, revenueToday: "5040.00", revenueThisMonth: "36960.00" },
  { id: "p-7", name: "Prime Angus Beef Ribeye", nameBn: "অ্যাঙ্গাস বিফ রিবআই", sku: "KIT-RIB-01", category: "Grills & Steaks", categoryBn: "গ্রিল ও স্টেক", basePrice: "1350.00", costPrice: "682.00", taxRate: "5", unit: "Platter", stock: 22, isActive: true, soldToday: 28, soldThisMonth: 195, revenueToday: "37800.00", revenueThisMonth: "263250.00" },
  { id: "p-8", name: "Grilled Norwegian Salmon", nameBn: "নরওয়েজিয়ান সালমন", sku: "KIT-SLM-02", category: "Grills & Steaks", categoryBn: "গ্রিল ও স্টেক", basePrice: "1480.00", costPrice: "720.00", taxRate: "5", unit: "Platter", stock: 14, isActive: true, soldToday: 16, soldThisMonth: 110, revenueToday: "23680.00", revenueThisMonth: "162800.00" },
  { id: "p-9", name: "Classic Caesar Bowl", nameBn: "সিজার বোউল", sku: "KIT-CSR-03", category: "Mains & Bowls", categoryBn: "মেইনস ও বোউল", basePrice: "450.00", costPrice: "120.00", taxRate: "5", unit: "Bowl", stock: 35, isActive: true, soldToday: 22, soldThisMonth: 164, revenueToday: "9900.00", revenueThisMonth: "73800.00" },
  { id: "p-10", name: "Truffle Parmesan Fries", nameBn: "ট্রাফল ফ্রাইজ", sku: "KIT-FRI-04", category: "Mains & Bowls", categoryBn: "মেইনস ও বোউল", basePrice: "290.00", costPrice: "58.00", taxRate: "5", unit: "Plate", stock: 50, isActive: true, soldToday: 30, soldThisMonth: 220, revenueToday: "8700.00", revenueThisMonth: "63800.00" },
  { id: "p-11", name: "Artisan Sourdough Toast & Eggs", nameBn: "সাওয়ারডো টোস্ট", sku: "BAK-SDT-03", category: "Bakery & Desserts", categoryBn: "বেকারি ও ডেজার্ট", basePrice: "350.00", costPrice: "80.00", taxRate: "5", unit: "Plate", stock: 40, isActive: true, soldToday: 34, soldThisMonth: 245, revenueToday: "11900.00", revenueThisMonth: "85750.00" },
  { id: "p-12", name: "Crispy Calamari Basket", nameBn: "ক্রিস্পি ক্যালামারি", sku: "KIT-CLM-05", category: "Mains & Bowls", categoryBn: "মেইনস ও বোউল", basePrice: "420.00", costPrice: "135.00", taxRate: "5", unit: "Basket", stock: 30, isActive: true, soldToday: 22, soldThisMonth: 156, revenueToday: "9240.00", revenueThisMonth: "65520.00" },
];

const STOCK_DB: StockData[] = [
  { productName: "Arabica Whole Coffee Beans (Ethiopian Yirgacheffe)", productNameBn: "আরাবিকা কফি বিন", sku: "RAW-COF-01", quantity: 42.5, unit: "kg", costPrice: "1200.00", minThreshold: 15, warehouse: "Central Flagship Store", expiryDate: "2027-05-30", dailyConsumption: 5.4, daysUntilDepletion: 7.9 },
  { productName: "Pasteurized Full-Cream Milk (1L)", productNameBn: "ফুল-ক্রিম দুধ", sku: "RAW-MLK-02", quantity: 84, unit: "L", costPrice: "95.00", minThreshold: 30, warehouse: "Barista Cold Storage", expiryDate: "2026-12-05", dailyConsumption: 12.0, daysUntilDepletion: 7.0 },
  { productName: "Prime Angus Beef Ribeye Loins", productNameBn: "বিফ রিবআই", sku: "RAW-MEAT-03", quantity: 16.8, unit: "kg", costPrice: "2400.00", minThreshold: 20, warehouse: "Central Flagship Store", expiryDate: "2026-12-18", dailyConsumption: 3.5, daysUntilDepletion: 4.8 },
  { productName: "French Lactic Butter Blocks (82% Fat)", productNameBn: "ফ্রেঞ্চ বাটার", sku: "RAW-BTR-04", quantity: 28.0, unit: "kg", costPrice: "1150.00", minThreshold: 10, warehouse: "Barista Cold Storage", expiryDate: "2027-02-14", dailyConsumption: 2.0, daysUntilDepletion: 14.0 },
  { productName: "Kyoto Grade Ceremonial Matcha", productNameBn: "মাচ্চা পাউডার", sku: "RAW-MTC-05", quantity: 3.2, unit: "kg", costPrice: "4800.00", minThreshold: 5, warehouse: "Central Flagship Store", dailyConsumption: 0.8, daysUntilDepletion: 4.0 },
  { productName: "Fresh Free-Range Eggs (30 pcs)", productNameBn: "দেশি ডিম", sku: "RAW-EGG-06", quantity: 120, unit: "pcs", costPrice: "12.00", minThreshold: 60, warehouse: "Barista Cold Storage", expiryDate: "2026-12-10", dailyConsumption: 25, daysUntilDepletion: 4.8 },
  { productName: "Norwegian Salmon Fillets", productNameBn: "সালমন ফিলেট", sku: "RAW-SLM-07", quantity: 8.5, unit: "kg", costPrice: "3200.00", minThreshold: 10, warehouse: "Central Flagship Store", expiryDate: "2026-12-02", dailyConsumption: 2.0, daysUntilDepletion: 4.3 },
  { productName: "All-Purpose Flour (Premium)", productNameBn: "ময়দা", sku: "RAW-FLR-08", quantity: 45.0, unit: "kg", costPrice: "65.00", minThreshold: 20, warehouse: "Central Flagship Store", dailyConsumption: 4.0, daysUntilDepletion: 11.3 },
  { productName: "Caramel Syrup (1L Bottles)", productNameBn: "ক্যারামেল সিরাপ", sku: "RAW-CRM-09", quantity: 6, unit: "bottles", costPrice: "450.00", minThreshold: 4, warehouse: "Barista Cold Storage", dailyConsumption: 1.2, daysUntilDepletion: 5.0 },
  { productName: "Olive Oil Extra Virgin (500ml)", productNameBn: "অলিভ অয়েল", sku: "RAW-OIL-10", quantity: 8, unit: "bottles", costPrice: "680.00", minThreshold: 3, warehouse: "Central Flagship Store", dailyConsumption: 0.5, daysUntilDepletion: 16.0 },
];

const ORDERS_DB: OrderData[] = [
  { id: "ord-1092", orderNumber: "ORD-20261126-1092", type: "DINE_IN", tableNumber: "T-04 (Corner)", status: "PREPARING", total: "3780.00", paidAmount: "3780.00", time: "11:42 AM", cashierName: "Arif Rahman", itemCount: 5 },
  { id: "ord-1091", orderNumber: "ORD-20261126-1091", type: "TAKEAWAY", tableNumber: "Counter", status: "COMPLETED", total: "934.50", paidAmount: "1000.00", time: "11:28 AM", cashierName: "Fatima R.", itemCount: 3 },
  { id: "ord-1090", orderNumber: "ORD-20261126-1090", type: "DINE_IN", tableNumber: "T-09", status: "COMPLETED", total: "2473.80", paidAmount: "2473.80", time: "10:54 AM", cashierName: "Arif Rahman", itemCount: 4 },
  { id: "ord-1089", orderNumber: "ORD-20261126-1089", type: "DELIVERY", tableNumber: "Rider", status: "COMPLETED", total: "2150.00", paidAmount: "2150.00", time: "10:22 AM", cashierName: "Sadia Islam", itemCount: 6 },
  { id: "ord-1088", orderNumber: "ORD-20261126-1088", type: "DINE_IN", tableNumber: "T-02", status: "SERVED", total: "1560.00", paidAmount: "1560.00", time: "9:45 AM", cashierName: "Arif Rahman", itemCount: 3 },
];

const CUSTOMERS_DB: CustomerData[] = [
  { id: "c-101", name: "Arif Rahman", phone: "+880 1711-000001", tier: "PLATINUM", totalSpent: "48250.00", visitCount: 38, loyaltyPoints: 1450, lastVisit: "Today, 11:20 AM" },
  { id: "c-102", name: "Dr. Nusrat Jahan", phone: "+880 1811-000002", tier: "GOLD", totalSpent: "24600.00", visitCount: 19, loyaltyPoints: 680, lastVisit: "Yesterday, 4:15 PM" },
  { id: "c-103", name: "Tanvir Ahmed", phone: "+880 1911-000003", tier: "SILVER", totalSpent: "14200.00", visitCount: 12, loyaltyPoints: 340, lastVisit: "3 days ago" },
  { id: "c-104", name: "Farhana Chowdhury", phone: "+880 1611-000004", tier: "BRONZE", totalSpent: "5800.00", visitCount: 5, loyaltyPoints: 120, lastVisit: "1 week ago" },
  { id: "c-105", name: "Kamrul Hasan", phone: "+880 1511-000005", tier: "GOLD", totalSpent: "31500.00", visitCount: 26, loyaltyPoints: 890, lastVisit: "4 days ago" },
];

const EMPLOYEES_DB: EmployeeData[] = [
  { id: "e-1", name: "Arif Rahman", position: "General Store Manager", department: "Management", salary: "45000", clockedIn: true, shiftHours: 8.5 },
  { id: "e-2", name: "Tanvir Ahmed", position: "Head Barista", department: "Beverage & Barista", salary: "30000", clockedIn: true, shiftHours: 8.0 },
  { id: "e-3", name: "Sadia Islam", position: "Senior POS Cashier", department: "Front Desk & POS", salary: "22000", clockedIn: true, shiftHours: 7.8 },
  { id: "e-4", name: "Chef Kamrul Hasan", position: "Executive Kitchen Chef", department: "Kitchen & Grills", salary: "40000", clockedIn: false, shiftHours: 8.0 },
  { id: "e-5", name: "Fatima Noor", position: "Pastry & Bakery Chef", department: "Kitchen & Grills", salary: "28000", clockedIn: true, shiftHours: 8.5 },
  { id: "e-6", name: "Mehedi Hasan", position: "Table Expeditor / Server", department: "Service Staff", salary: "18000", clockedIn: true, shiftHours: 6.5 },
];

const SUPPLIERS_DB: SupplierData[] = [
  { name: "Artisan Coffee Roasters Ltd", contact: "Rafiqul Islam", phone: "+880 1712-345678", category: "Specialty Coffee & Syrups", poCount: 18, paymentTerms: "Net 15 Days" },
  { name: "Bengal Organic Agro Farms", contact: "Dr. Nazmul Huda", phone: "+880 1819-876543", category: "Fresh Dairy, Meats & Herbs", poCount: 24, paymentTerms: "Weekly Bank Transfer" },
  { name: "Gourmet Bakery Imports BD", contact: "Sarah Gomez", phone: "+880 1914-112233", category: "French Butter, Flour, Yeast", poCount: 12, paymentTerms: "Cash on Delivery" },
];

const EXPENSES_DB: ExpenseData[] = [
  { description: "Monthly Generator Fuel & Maintenance", amount: "14500.00", method: "CASH", status: "APPROVED", date: "Today", category: "Utilities" },
  { description: "Biodegradable Takeaway Packaging & Cups", amount: "8400.00", method: "BKASH", status: "APPROVED", date: "Yesterday", category: "Supplies" },
  { description: "Kitchen Exhaust Hood Deep Cleaning", amount: "4500.00", method: "CASH", status: "PENDING", date: "Today", category: "Repairs & Maintenance" },
  { description: "Commercial Store Rent — November", amount: "65000.00", method: "BANK", status: "APPROVED", date: "Nov 1", category: "Rent" },
  { description: "Staff Monthly Salary Disbursement", amount: "183000.00", method: "BANK", status: "APPROVED", date: "Nov 25", category: "Salary" },
];

// Financial Summary (from Reports page)
const FINANCIALS = {
  revenue: "348200.00",
  cogs: "112400.00",
  grossProfit: "235800.00",
  operatingExpenses: "79500.00",
  operatingProfit: "156300.00",
  netProfit: "137900.00",
  grossMarginPct: "67.7",
  netMarginPct: "39.6",
  cashOnHand: "75800.00",
  bankBalance: "645200.00",
  inventoryValue: "384500.00",
  accountsPayable: "86000.00",
  vatPayable: "18400.00",
  ownerEquity: "720000.00",
};

// Dashboard KPIs (from Dashboard page)
const DASHBOARD_KPIS = {
  grossSalesToday: "75800.00",
  totalOrdersToday: 142,
  netProfitToday: "29450.00",
  activeTables: 14,
  totalTables: 18,
  avgOrderValue: "533.80",
  peakHour: "7 PM",
  peakHourRevenue: "10000.00",
};

// ═══════════════════════════════════════════════════════════════════════
// ░░░ 2. BILINGUAL INTENT ENGINE ░░░
// Understands Bangla, English, mixed, informal, formal
// ═══════════════════════════════════════════════════════════════════════

type IntentKey =
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "SHOPPING_LIST"
  | "PROFIT_LOSS"
  | "REVENUE_TODAY"
  | "REVENUE_MONTH"
  | "TOP_SELLING"
  | "SLOW_SELLING"
  | "MARGIN_ANALYSIS"
  | "EXPENSE_SUMMARY"
  | "SALARY_COST"
  | "CUSTOMER_VIP"
  | "CUSTOMER_STATS"
  | "STAFF_ON_DUTY"
  | "STAFF_COST"
  | "ORDER_STATUS"
  | "ORDER_TODAY"
  | "SUPPLIER_INFO"
  | "CASH_POSITION"
  | "INVENTORY_VALUE"
  | "FORECAST"
  | "EXPIRY_ALERT"
  | "DAILY_SUMMARY"
  | "HELP"
  | "GREETING"
  | "UNKNOWN";

interface IntentPattern {
  key: IntentKey;
  patterns: RegExp[];
}

const INTENT_PATTERNS: IntentPattern[] = [
  {
    key: "GREETING",
    patterns: [
      /^(hi|hello|hey|হ্যালো|হায়|আচ্ছালামু|আসসালামু|সালাম|কেমন আছ|কি অবস্থা|কি খবর)/i,
    ],
  },
  {
    key: "LOW_STOCK",
    patterns: [
      /low\s*stock/i, /কম\s*স্টক/i, /স্টক\s*কম/i, /stock\s*(kam|kom)/i,
      /কতটুকু\s*আছে/i, /মজুদ\s*কম/i, /কম\s*মজুদ/i, /stock\s*alert/i,
      /stock\s*warning/i, /low\s*inventory/i, /স্টক.*(alert|সতর্ক)/i,
      /কি\s*কম\s*আছে/i, /কোনটা\s*কম/i, /কোনগুলো\s*কম/i,
    ],
  },
  {
    key: "OUT_OF_STOCK",
    patterns: [
      /out\s*of\s*stock/i, /শেষ\s*হয়ে/i, /স্টক\s*শেষ/i, /stock\s*nai/i,
      /stock\s*shesh/i, /stock\s*ses/i, /finished/i, /ফুরিয়ে/i,
      /কি\s*শেষ/i, /শেষ\s*হয়েছে/i, /বাজার\s*শেষ/i, /কি\s*নেই/i,
    ],
  },
  {
    key: "SHOPPING_LIST",
    patterns: [
      /বাজার/i, /shopping\s*list/i, /কি\s*(আনতে|কিনতে)/i, /buy/i,
      /purchase/i, /reorder/i, /restock/i, /কি\s*লাগবে/i, /কি\s*দরকার/i,
      /bazar/i, /bazaar/i, /কেনাকাটা/i, /অর্ডার\s*দিতে/i,
      /কি\s*কি\s*বাজার/i, /বাজার\s*আনতে/i, /কিনতে\s*হবে/i,
    ],
  },
  {
    key: "PROFIT_LOSS",
    patterns: [
      /profit/i, /loss/i, /লাভ/i, /ক্ষতি/i, /lav/i, /khoti/i,
      /কতটুকু\s*প্রফিট/i, /কত\s*লাভ/i, /কত\s*ক্ষতি/i, /p\s*&\s*l/i,
      /pnl/i, /net\s*income/i, /margin/i, /মার্জিন/i, /আয়/i, /ব্যয়/i,
    ],
  },
  {
    key: "REVENUE_TODAY",
    patterns: [
      /today.*(sale|revenue|বিক্রয়)/i, /আজ.*(বিক্রয়|সেল|বিক্রি)/i,
      /আজকে.*(বিক্রয়|সেল|বিক্রি)/i, /daily\s*(sale|revenue)/i,
      /বিক্রয়\s*আজ/i, /আজ\s*কত\s*হয়েছে/i, /আজ\s*কত\s*বিক্রি/i,
      /ajke.*bikri/i, /today.*earning/i, /sales\s*today/i,
    ],
  },
  {
    key: "REVENUE_MONTH",
    patterns: [
      /month.*(sale|revenue)/i, /মাসিক.*(বিক্রয়|সেল)/i,
      /এই\s*মাসে/i, /মাসের\s*বিক্রয়/i, /monthly/i,
      /this\s*month/i, /চলতি\s*মাস/i,
    ],
  },
  {
    key: "TOP_SELLING",
    patterns: [
      /top\s*sell/i, /best\s*sell/i, /সবচেয়ে\s*বেশি\s*বিক্র/i,
      /বেশি\s*বিক্রি/i, /most\s*popular/i, /জনপ্রিয়/i,
      /hit\s*item/i, /bestseller/i, /কোনটা\s*বেশি\s*বিক/i,
    ],
  },
  {
    key: "SLOW_SELLING",
    patterns: [
      /slow\s*sell/i, /কম\s*বিক্রি/i, /slow\s*mover/i,
      /বিক্রি\s*হচ্ছে\s*না/i, /কোনটা\s*কম\s*যাচ্ছে/i,
      /dead\s*stock/i, /not\s*selling/i,
    ],
  },
  {
    key: "MARGIN_ANALYSIS",
    patterns: [
      /margin/i, /মার্জিন/i, /food\s*cost/i, /খাদ্য\s*খরচ/i,
      /cost\s*price/i, /কস্ট/i, /profitab/i, /লাভজনক/i,
      /কোনটার\s*লাভ\s*বেশি/i, /কোন\s*আইটেমে\s*বেশি/i,
    ],
  },
  {
    key: "EXPENSE_SUMMARY",
    patterns: [
      /expense/i, /খরচ/i, /ব্যয়/i, /khoroch/i, /cost/i,
      /কত\s*খরচ/i, /মোট\s*খরচ/i, /operational\s*cost/i,
      /running\s*cost/i, /operating\s*expense/i,
    ],
  },
  {
    key: "SALARY_COST",
    patterns: [
      /salary/i, /বেতন/i, /স্যালারি/i, /payroll/i, /wage/i,
      /কর্মচারী\s*খরচ/i, /staff\s*cost/i, /মাসিক\s*বেতন/i,
    ],
  },
  {
    key: "CUSTOMER_VIP",
    patterns: [
      /vip/i, /platinum/i, /top\s*customer/i, /best\s*customer/i,
      /ভিআইপি/i, /প্ল্যাটিনাম/i, /সেরা\s*কাস্টমার/i,
      /loyalty/i, /লয়ালটি/i, /বড়\s*ক্রেতা/i,
    ],
  },
  {
    key: "CUSTOMER_STATS",
    patterns: [
      /customer/i, /কাস্টমার/i, /গ্রাহক/i, /ক্রেতা/i,
      /কত\s*জন\s*কাস্টমার/i, /total\s*customer/i,
    ],
  },
  {
    key: "STAFF_ON_DUTY",
    patterns: [
      /on\s*duty/i, /ডিউটিতে/i, /কে\s*আছে/i, /staff/i,
      /কর্মচারী/i, /clocked\s*in/i, /shift/i, /শিফট/i,
      /কে\s*কাজ\s*করছে/i, /কারা\s*আছে/i,
    ],
  },
  {
    key: "STAFF_COST",
    patterns: [
      /staff\s*cost/i, /payroll/i, /salary\s*total/i,
      /মোট\s*বেতন/i, /কর্মচারী\s*খরচ/i,
    ],
  },
  {
    key: "ORDER_STATUS",
    patterns: [
      /order\s*status/i, /অর্ডার\s*অবস্থা/i, /pending\s*order/i,
      /kitchen\s*status/i, /কিচেনে/i, /রান্না/i,
      /কোন\s*অর্ডার/i, /preparing/i, /ready/i,
    ],
  },
  {
    key: "ORDER_TODAY",
    patterns: [
      /order.*today/i, /today.*order/i, /আজকের\s*অর্ডার/i,
      /আজ\s*কতটা\s*অর্ডার/i, /total\s*order/i, /মোট\s*অর্ডার/i,
    ],
  },
  {
    key: "SUPPLIER_INFO",
    patterns: [
      /supplier/i, /সাপ্লায়ার/i, /vendor/i, /পাইকার/i,
      /কার\s*কাছ\s*থেকে\s*কিনি/i, /কোথা\s*থেকে\s*আসে/i,
    ],
  },
  {
    key: "CASH_POSITION",
    patterns: [
      /cash/i, /ক্যাশ/i, /bank/i, /ব্যাংক/i, /নগদ/i,
      /কত\s*টাকা\s*আছে/i, /ব্যালেন্স/i, /balance/i,
      /হাতে\s*কত/i, /তরল\s*সম্পদ/i, /liquidity/i,
    ],
  },
  {
    key: "INVENTORY_VALUE",
    patterns: [
      /inventory\s*value/i, /মজুদের\s*মূল্য/i, /stock\s*value/i,
      /total\s*inventory/i, /মোট\s*মজুদ/i,
    ],
  },
  {
    key: "FORECAST",
    patterns: [
      /forecast/i, /predict/i, /পূর্বাভাস/i, /আগামী/i,
      /next\s*week/i, /next\s*month/i, /projection/i,
      /কত\s*হতে\s*পারে/i, /সম্ভাবনা/i,
    ],
  },
  {
    key: "EXPIRY_ALERT",
    patterns: [
      /expir/i, /মেয়াদ/i, /expire\s*date/i, /best\s*before/i,
      /মেয়াদোত্তীর্ণ/i, /পচে\s*যাবে/i, /নষ্ট\s*হবে/i,
    ],
  },
  {
    key: "DAILY_SUMMARY",
    patterns: [
      /daily\s*summary/i, /দৈনিক\s*সারসংক্ষেপ/i, /আজকের\s*সামারি/i,
      /overview/i, /সব\s*মিলিয়ে/i, /overall/i, /summary/i,
      /সারমর্ম/i, /পুরো\s*হিসাব/i, /full\s*report/i,
    ],
  },
  {
    key: "HELP",
    patterns: [
      /help/i, /সাহায্য/i, /কি\s*জিজ্ঞেস/i, /কি\s*প্রশ্ন/i,
      /কি\s*জানতে\s*পারি/i, /what\s*can\s*you/i, /তুমি\s*কি\s*পার/i,
    ],
  },
];

function detectIntent(query: string): IntentKey {
  const q = query.trim().toLowerCase();
  for (const { key, patterns } of INTENT_PATTERNS) {
    for (const p of patterns) {
      if (p.test(q)) return key;
    }
  }
  return "UNKNOWN";
}

// ═══════════════════════════════════════════════════════════════════════
// ░░░ 3. RESPONSE GENERATOR — Rich structured responses ░░░
// ═══════════════════════════════════════════════════════════════════════

interface AiResponse {
  text: string;
  textBn: string;
  dataCards?: DataCard[];
  confidence: string;
  source: string;
}

interface DataCard {
  label: string;
  value: string;
  icon?: string;
  color?: string;
  trend?: string;
}

function safeDecimal(val: string | number | undefined): Decimal {
  try {
    return new Decimal(val || "0");
  } catch {
    return new Decimal(0);
  }
}

function generateResponse(intent: IntentKey, isBn: boolean): AiResponse {
  switch (intent) {
    case "GREETING": {
      return {
        text: "Hello! I'm your NEXORA AI Business Advisor. I can analyze your inventory, sales, profit/loss, customers, staff, and more. Ask me anything!",
        textBn: "আসসালামু আলাইকুম! আমি আপনার নেক্সোরা এআই বিজনেস অ্যাডভাইজার। আমি আপনার ইনভেন্টরি, বিক্রয়, লাভ-ক্ষতি, কাস্টমার, স্টাফ সবকিছু বিশ্লেষণ করতে পারি। যেকোনো প্রশ্ন করুন!",
        confidence: "100%",
        source: "System",
      };
    }

    case "LOW_STOCK": {
      const lowItems = STOCK_DB.filter((s) => s.quantity <= s.minThreshold);
      const criticalItems = STOCK_DB.filter((s) => s.daysUntilDepletion <= 5);
      const itemLines = lowItems.map(
        (s) =>
          `⚠️ ${isBn ? s.productNameBn : s.productName}: ${s.quantity} ${s.unit} বাকি (ন্যূনতম: ${s.minThreshold} ${s.unit}) — আর ${s.daysUntilDepletion} দিন চলবে`
      );
      const itemLinesEn = lowItems.map(
        (s) =>
          `⚠️ ${s.productName}: ${s.quantity} ${s.unit} remaining (min: ${s.minThreshold} ${s.unit}) — ${s.daysUntilDepletion} days left`
      );
      return {
        text: `🚨 **Low Stock Alert — ${lowItems.length} items below threshold, ${criticalItems.length} critical (< 5 days)**\n\n${itemLinesEn.join("\n")}\n\n📋 **Action Required**: Place purchase orders for critical items immediately.`,
        textBn: `🚨 **লো স্টক সতর্কতা — ${lowItems.length}টি আইটেম ন্যূনতমের নিচে, ${criticalItems.length}টি ক্রিটিক্যাল (< ৫ দিন)**\n\n${itemLines.join("\n")}\n\n📋 **এখনই পদক্ষেপ নিন**: ক্রিটিক্যাল আইটেমগুলোর জন্য এখনই পার্চেজ অর্ডার দিন।`,
        dataCards: [
          { label: isBn ? "লো স্টক আইটেম" : "Low Stock Items", value: `${lowItems.length}টি`, color: "amber" },
          { label: isBn ? "ক্রিটিক্যাল (<৫দিন)" : "Critical (<5 days)", value: `${criticalItems.length}টি`, color: "red" },
          { label: isBn ? "মোট মজুদ মূল্য" : "Total Inventory Value", value: formatMoney(FINANCIALS.inventoryValue), color: "blue" },
        ],
        confidence: "96%",
        source: "Inventory Module",
      };
    }

    case "OUT_OF_STOCK": {
      const outItems = STOCK_DB.filter((s) => s.quantity <= 0);
      const nearZero = STOCK_DB.filter(
        (s) => s.daysUntilDepletion <= 3 && s.quantity > 0
      );
      const nearLines = nearZero.map(
        (s) =>
          `🔴 ${isBn ? s.productNameBn : s.productName}: মাত্র ${s.quantity} ${s.unit} — আর ${s.daysUntilDepletion} দিনের মধ্যে শেষ হবে`
      );
      const nearLinesEn = nearZero.map(
        (s) =>
          `🔴 ${s.productName}: Only ${s.quantity} ${s.unit} — will deplete in ${s.daysUntilDepletion} days`
      );
      return {
        text: outItems.length > 0
          ? `❌ **${outItems.length} items are completely out of stock!**\n\n${outItems.map((s) => `• ${s.productName}`).join("\n")}`
          : `✅ **No items are completely out of stock right now.** However, ${nearZero.length} items are critically low:\n\n${nearLinesEn.join("\n")}\n\n⏰ These will run out within 3 days if not restocked.`,
        textBn: outItems.length > 0
          ? `❌ **${outItems.length}টি আইটেম সম্পূর্ণ শেষ!**\n\n${outItems.map((s) => `• ${s.productNameBn}`).join("\n")}`
          : `✅ **এখন কোনো আইটেম সম্পূর্ণ শেষ হয়নি।** তবে ${nearZero.length}টি আইটেম ক্রিটিক্যালি কম:\n\n${nearLines.join("\n")}\n\n⏰ রিস্টক না করলে ৩ দিনের মধ্যে শেষ হয়ে যাবে।`,
        dataCards: [
          { label: isBn ? "সম্পূর্ণ শেষ" : "Completely Out", value: `${outItems.length}টি`, color: "red" },
          { label: isBn ? "ক্রিটিক্যাল (<৩দিন)" : "Near Zero (<3d)", value: `${nearZero.length}টি`, color: "amber" },
        ],
        confidence: "97%",
        source: "Inventory Module",
      };
    }

    case "SHOPPING_LIST": {
      const needRestock = STOCK_DB.filter(
        (s) => s.quantity <= s.minThreshold || s.daysUntilDepletion <= 7
      ).sort((a, b) => a.daysUntilDepletion - b.daysUntilDepletion);

      const listLines = needRestock.map((s) => {
        const qtyNeeded = Math.max(0, s.minThreshold * 2 - s.quantity);
        const estCost = safeDecimal(s.costPrice).mul(qtyNeeded).toFixed(0);
        return `🛒 ${isBn ? s.productNameBn : s.productName}: ${qtyNeeded.toFixed(1)} ${s.unit} আনতে হবে (আনুমানিক খরচ: ৳${estCost})`;
      });
      const listLinesEn = needRestock.map((s) => {
        const qtyNeeded = Math.max(0, s.minThreshold * 2 - s.quantity);
        const estCost = safeDecimal(s.costPrice).mul(qtyNeeded).toFixed(0);
        return `🛒 ${s.productName}: Need ${qtyNeeded.toFixed(1)} ${s.unit} (est. cost: ৳${estCost})`;
      });

      const totalCost = needRestock.reduce((sum, s) => {
        const qtyNeeded = Math.max(0, s.minThreshold * 2 - s.quantity);
        return sum.plus(safeDecimal(s.costPrice).mul(qtyNeeded));
      }, new Decimal(0));

      return {
        text: `📋 **Shopping List — ${needRestock.length} items need restocking**\n\n${listLinesEn.join("\n")}\n\n💰 **Estimated Total Purchase Cost: ${formatMoney(totalCost.toFixed(2))}**\n\n🏪 **Recommended Suppliers:**\n• Coffee & Syrups → Artisan Coffee Roasters Ltd (Net 15 Days)\n• Dairy, Meats & Herbs → Bengal Organic Agro Farms (Weekly Transfer)\n• Butter, Flour, Yeast → Gourmet Bakery Imports BD (COD)`,
        textBn: `📋 **বাজারের তালিকা — ${needRestock.length}টি আইটেম রিস্টক করতে হবে**\n\n${listLines.join("\n")}\n\n💰 **আনুমানিক মোট খরচ: ${formatMoney(totalCost.toFixed(2))}**\n\n🏪 **সাপ্লায়ার:**\n• কফি ও সিরাপ → Artisan Coffee Roasters Ltd (১৫ দিন ক্রেডিট)\n• দুধ, মাংস ও হার্বস → Bengal Organic Agro Farms (সাপ্তাহিক ট্রান্সফার)\n• বাটার, ময়দা, ইস্ট → Gourmet Bakery Imports BD (COD)`,
        dataCards: [
          { label: isBn ? "রিস্টক আইটেম" : "Items to Restock", value: `${needRestock.length}টি`, color: "amber" },
          { label: isBn ? "মোট আনুমানিক খরচ" : "Est. Total Cost", value: formatMoney(totalCost.toFixed(2)), color: "red" },
          { label: isBn ? "সাপ্লায়ার" : "Suppliers", value: `${SUPPLIERS_DB.length}টি`, color: "blue" },
        ],
        confidence: "94%",
        source: "Inventory + Suppliers",
      };
    }

    case "PROFIT_LOSS": {
      const grossMargin = safeDecimal(FINANCIALS.grossProfit).div(safeDecimal(FINANCIALS.revenue)).mul(100).toFixed(1);
      const netMargin = safeDecimal(FINANCIALS.netProfit).div(safeDecimal(FINANCIALS.revenue)).mul(100).toFixed(1);
      return {
        text: `📊 **Profit & Loss Statement — This Month**\n\n💰 **Revenue**: ${formatMoney(FINANCIALS.revenue)}\n📦 **Cost of Goods Sold (COGS)**: ${formatMoney(FINANCIALS.cogs)}\n📈 **Gross Profit**: ${formatMoney(FINANCIALS.grossProfit)} (${grossMargin}% margin)\n🏢 **Operating Expenses**: ${formatMoney(FINANCIALS.operatingExpenses)}\n✅ **Operating Profit**: ${formatMoney(FINANCIALS.operatingProfit)}\n🎯 **Net Profit**: ${formatMoney(FINANCIALS.netProfit)} (${netMargin}% net margin)\n\n💡 Your business is **profitable** with a healthy ${grossMargin}% gross margin. Food cost is well-controlled at ${safeDecimal("100").minus(grossMargin).toFixed(1)}%.`,
        textBn: `📊 **লাভ-ক্ষতির হিসাব — চলতি মাস**\n\n💰 **মোট বিক্রয় (রেভিনিউ)**: ${formatMoney(FINANCIALS.revenue)}\n📦 **পণ্য খরচ (COGS)**: ${formatMoney(FINANCIALS.cogs)}\n📈 **গ্রস প্রফিট**: ${formatMoney(FINANCIALS.grossProfit)} (${grossMargin}% মার্জিন)\n🏢 **অপারেটিং খরচ**: ${formatMoney(FINANCIALS.operatingExpenses)}\n✅ **অপারেটিং প্রফিট**: ${formatMoney(FINANCIALS.operatingProfit)}\n🎯 **নিট প্রফিট**: ${formatMoney(FINANCIALS.netProfit)} (${netMargin}% নিট মার্জিন)\n\n💡 আপনার ব্যবসা **লাভজনক** — গ্রস মার্জিন ${grossMargin}% যা চমৎকার। খাদ্য খরচ মাত্র ${safeDecimal("100").minus(grossMargin).toFixed(1)}%।`,
        dataCards: [
          { label: isBn ? "মোট বিক্রয়" : "Revenue", value: formatMoney(FINANCIALS.revenue), color: "blue" },
          { label: isBn ? "গ্রস প্রফিট" : "Gross Profit", value: formatMoney(FINANCIALS.grossProfit), color: "emerald", trend: `${grossMargin}%` },
          { label: isBn ? "নিট প্রফিট" : "Net Profit", value: formatMoney(FINANCIALS.netProfit), color: "gold", trend: `${netMargin}%` },
          { label: isBn ? "মোট খরচ" : "Total Expenses", value: formatMoney(safeDecimal(FINANCIALS.cogs).plus(safeDecimal(FINANCIALS.operatingExpenses)).toFixed(2)), color: "red" },
        ],
        confidence: "98%",
        source: "Accounting & Reports",
      };
    }

    case "REVENUE_TODAY": {
      return {
        text: `📈 **Today's Sales Summary**\n\n💰 **Gross Sales**: ${formatMoney(DASHBOARD_KPIS.grossSalesToday)}\n🛒 **Total Orders**: ${DASHBOARD_KPIS.totalOrdersToday}\n📊 **Average Order Value**: ${formatMoney(DASHBOARD_KPIS.avgOrderValue)}\n🎯 **Net Profit (est.)**: ${formatMoney(DASHBOARD_KPIS.netProfitToday)}\n🕐 **Peak Hour**: ${DASHBOARD_KPIS.peakHour} (${formatMoney(DASHBOARD_KPIS.peakHourRevenue)})\n📍 **Active Tables**: ${DASHBOARD_KPIS.activeTables} / ${DASHBOARD_KPIS.totalTables}`,
        textBn: `📈 **আজকের বিক্রয় সামারি**\n\n💰 **মোট বিক্রয়**: ${formatMoney(DASHBOARD_KPIS.grossSalesToday)}\n🛒 **মোট অর্ডার**: ${DASHBOARD_KPIS.totalOrdersToday}টি\n📊 **গড় অর্ডার ভ্যালু**: ${formatMoney(DASHBOARD_KPIS.avgOrderValue)}\n🎯 **নিট প্রফিট (আনুমানিক)**: ${formatMoney(DASHBOARD_KPIS.netProfitToday)}\n🕐 **পিক আওয়ার**: সন্ধ্যা ৭টা (${formatMoney(DASHBOARD_KPIS.peakHourRevenue)})\n📍 **অ্যাক্টিভ টেবিল**: ${DASHBOARD_KPIS.activeTables} / ${DASHBOARD_KPIS.totalTables}`,
        dataCards: [
          { label: isBn ? "আজকের বিক্রয়" : "Today's Sales", value: formatMoney(DASHBOARD_KPIS.grossSalesToday), color: "gold" },
          { label: isBn ? "মোট অর্ডার" : "Total Orders", value: `${DASHBOARD_KPIS.totalOrdersToday}`, color: "blue" },
          { label: isBn ? "নিট প্রফিট" : "Net Profit", value: formatMoney(DASHBOARD_KPIS.netProfitToday), color: "emerald" },
        ],
        confidence: "97%",
        source: "POS Sales Engine",
      };
    }

    case "REVENUE_MONTH": {
      return {
        text: `📊 **This Month's Revenue Report**\n\n💰 **Total Revenue**: ${formatMoney(FINANCIALS.revenue)}\n📦 **COGS**: ${formatMoney(FINANCIALS.cogs)} (${safeDecimal(FINANCIALS.cogs).div(safeDecimal(FINANCIALS.revenue)).mul(100).toFixed(1)}%)\n🎯 **Net Profit**: ${formatMoney(FINANCIALS.netProfit)}\n📈 **Growth**: +18.2% vs last month`,
        textBn: `📊 **চলতি মাসের রেভিনিউ রিপোর্ট**\n\n💰 **মোট বিক্রয়**: ${formatMoney(FINANCIALS.revenue)}\n📦 **পণ্য খরচ**: ${formatMoney(FINANCIALS.cogs)} (${safeDecimal(FINANCIALS.cogs).div(safeDecimal(FINANCIALS.revenue)).mul(100).toFixed(1)}%)\n🎯 **নিট প্রফিট**: ${formatMoney(FINANCIALS.netProfit)}\n📈 **প্রবৃদ্ধি**: গত মাসের তুলনায় +১৮.২%`,
        dataCards: [
          { label: isBn ? "মাসিক রেভিনিউ" : "Monthly Revenue", value: formatMoney(FINANCIALS.revenue), color: "gold" },
          { label: isBn ? "নিট প্রফিট" : "Net Profit", value: formatMoney(FINANCIALS.netProfit), color: "emerald" },
          { label: isBn ? "প্রবৃদ্ধি" : "Growth (MoM)", value: "+18.2%", color: "blue", trend: "up" },
        ],
        confidence: "95%",
        source: "Reports Module",
      };
    }

    case "TOP_SELLING": {
      const sorted = [...PRODUCTS_DB].sort(
        (a, b) => b.soldThisMonth - a.soldThisMonth
      );
      const top5 = sorted.slice(0, 5);
      const lines = top5.map(
        (p, i) =>
          `${i + 1}. ${isBn ? p.nameBn : p.name} — ${p.soldThisMonth}টি বিক্রি, রেভিনিউ ${formatMoney(p.revenueThisMonth)}`
      );
      const linesEn = top5.map(
        (p, i) =>
          `${i + 1}. ${p.name} — ${p.soldThisMonth} sold, Revenue ${formatMoney(p.revenueThisMonth)}`
      );
      return {
        text: `🏆 **Top 5 Best-Selling Items (This Month)**\n\n${linesEn.join("\n")}\n\n💡 **Insight**: Caramel Macchiato leads in volume but Beef Ribeye leads in revenue. Consider combo offers to boost both.`,
        textBn: `🏆 **সর্বাধিক বিক্রিত ৫টি আইটেম (এই মাসে)**\n\n${lines.join("\n")}\n\n💡 **পরামর্শ**: ক্যারামেল মাকিয়াটো সংখ্যায় এগিয়ে কিন্তু বিফ রিবআই রেভিনিউতে এগিয়ে। কম্বো অফার দিলে দুটোই বাড়বে।`,
        dataCards: top5.slice(0, 3).map((p) => ({
          label: isBn ? p.nameBn : p.name,
          value: formatMoney(p.revenueThisMonth),
          color: "gold",
          trend: `${p.soldThisMonth} sold`,
        })),
        confidence: "96%",
        source: "Sales Analytics",
      };
    }

    case "SLOW_SELLING": {
      const sorted = [...PRODUCTS_DB].sort(
        (a, b) => a.soldThisMonth - b.soldThisMonth
      );
      const bottom3 = sorted.slice(0, 3);
      const lines = bottom3.map(
        (p) =>
          `📉 ${isBn ? p.nameBn : p.name} — মাত্র ${p.soldThisMonth}টি বিক্রি, দৈনিক গড় ${(p.soldThisMonth / 26).toFixed(1)}টি`
      );
      const linesEn = bottom3.map(
        (p) =>
          `📉 ${p.name} — Only ${p.soldThisMonth} sold, daily avg ${(p.soldThisMonth / 26).toFixed(1)}`
      );
      return {
        text: `📉 **Slow-Moving Items (This Month)**\n\n${linesEn.join("\n")}\n\n💡 **Recommendation**: Consider promotional pricing, combo bundles, or limited-time offers to boost sales.`,
        textBn: `📉 **ধীর গতির আইটেম (এই মাসে)**\n\n${lines.join("\n")}\n\n💡 **পরামর্শ**: প্রমোশনাল প্রাইসিং, কম্বো অফার বা সীমিত সময়ের ডিসকাউন্ট দিয়ে বিক্রি বাড়ান।`,
        confidence: "92%",
        source: "Sales Analytics",
      };
    }

    case "MARGIN_ANALYSIS": {
      const withMargin = PRODUCTS_DB.map((p) => ({
        ...p,
        margin: safeDecimal(p.basePrice)
          .minus(safeDecimal(p.costPrice))
          .div(safeDecimal(p.basePrice))
          .mul(100)
          .toFixed(1),
        profitPerUnit: safeDecimal(p.basePrice)
          .minus(safeDecimal(p.costPrice))
          .toFixed(2),
      })).sort((a, b) => parseFloat(b.margin) - parseFloat(a.margin));

      const top3 = withMargin.slice(0, 3);
      const bottom2 = withMargin.slice(-2);
      const lines = top3.map(
        (p) =>
          `✅ ${isBn ? p.nameBn : p.name}: ${p.margin}% মার্জিন (প্রতিটিতে ৳${p.profitPerUnit} লাভ)`
      );
      const linesEn = top3.map(
        (p) =>
          `✅ ${p.name}: ${p.margin}% margin (৳${p.profitPerUnit} profit/unit)`
      );
      const lowLines = bottom2.map(
        (p) =>
          `⚠️ ${isBn ? p.nameBn : p.name}: ${p.margin}% মার্জিন (প্রতিটিতে ৳${p.profitPerUnit} লাভ)`
      );
      const lowLinesEn = bottom2.map(
        (p) =>
          `⚠️ ${p.name}: ${p.margin}% margin (৳${p.profitPerUnit} profit/unit)`
      );
      return {
        text: `💎 **Margin Analysis — All Menu Items**\n\n🏆 **Highest Margin Items:**\n${linesEn.join("\n")}\n\n📉 **Lowest Margin Items:**\n${lowLinesEn.join("\n")}\n\n💡 **Insight**: Your beverage items (Coffee & Cold Brew) have the highest margins (75-82%). Focus on upselling drinks with every main course order.`,
        textBn: `💎 **মার্জিন বিশ্লেষণ — সব মেনু আইটেম**\n\n🏆 **সর্বোচ্চ মার্জিনের আইটেম:**\n${lines.join("\n")}\n\n📉 **সর্বনিম্ন মার্জিনের আইটেম:**\n${lowLines.join("\n")}\n\n💡 **পরামর্শ**: আপনার পানীয় আইটেমে (কফি, কোল্ড ব্রু) সর্বোচ্চ মার্জিন (৭৫-৮২%)। প্রতিটি মেইন কোর্সের সাথে ড্রিংক আপসেল করুন।`,
        dataCards: top3.map((p) => ({
          label: isBn ? p.nameBn : p.name,
          value: `${p.margin}%`,
          color: "emerald",
          trend: `৳${p.profitPerUnit}/unit`,
        })),
        confidence: "95%",
        source: "Product & Recipe Module",
      };
    }

    case "EXPENSE_SUMMARY": {
      const totalExpenses = EXPENSES_DB.reduce(
        (sum, e) => sum.plus(safeDecimal(e.amount)),
        new Decimal(0)
      );
      const byCategory: Record<string, Decimal> = {};
      for (const e of EXPENSES_DB) {
        byCategory[e.category] = (byCategory[e.category] || new Decimal(0)).plus(safeDecimal(e.amount));
      }
      const catLines = Object.entries(byCategory)
        .sort(([, a], [, b]) => b.minus(a).toNumber())
        .map(([cat, amt]) => `• ${cat}: ${formatMoney(amt.toFixed(2))}`);

      return {
        text: `💸 **Expense Summary — This Month**\n\n💰 **Total Expenses**: ${formatMoney(totalExpenses.toFixed(2))}\n\n📂 **By Category:**\n${catLines.join("\n")}\n\n💡 **Note**: Salary is the largest expense (${safeDecimal("183000").div(totalExpenses).mul(100).toFixed(0)}% of total). Consider staff schedule optimization during low-traffic hours.`,
        textBn: `💸 **খরচের সামারি — চলতি মাস**\n\n💰 **মোট খরচ**: ${formatMoney(totalExpenses.toFixed(2))}\n\n📂 **ক্যাটাগরি অনুযায়ী:**\n${catLines.join("\n")}\n\n💡 **পরামর্শ**: বেতনই সবচেয়ে বড় খরচ (${safeDecimal("183000").div(totalExpenses).mul(100).toFixed(0)}%)। কম ব্যস্ত সময়ে স্টাফ শিডিউল অপ্টিমাইজ করুন।`,
        dataCards: [
          { label: isBn ? "মোট খরচ" : "Total Expenses", value: formatMoney(totalExpenses.toFixed(2)), color: "red" },
          { label: isBn ? "বেতন" : "Salary", value: formatMoney("183000.00"), color: "amber" },
          { label: isBn ? "ভাড়া" : "Rent", value: formatMoney("65000.00"), color: "blue" },
        ],
        confidence: "96%",
        source: "Accounting Module",
      };
    }

    case "SALARY_COST": {
      const totalSalary = EMPLOYEES_DB.reduce(
        (sum, e) => sum.plus(safeDecimal(e.salary)),
        new Decimal(0)
      );
      const deptCosts: Record<string, Decimal> = {};
      for (const e of EMPLOYEES_DB) {
        deptCosts[e.department] = (deptCosts[e.department] || new Decimal(0)).plus(safeDecimal(e.salary));
      }
      const lines = Object.entries(deptCosts).map(
        ([dept, cost]) => `• ${dept}: ${formatMoney(cost.toFixed(2))} (${cost.div(totalSalary).mul(100).toFixed(0)}%)`
      );
      return {
        text: `👥 **Staff Salary Report**\n\n💰 **Monthly Payroll**: ${formatMoney(totalSalary.toFixed(2))}\n👨‍💼 **Total Staff**: ${EMPLOYEES_DB.length} members\n📊 **Avg. Salary**: ${formatMoney(totalSalary.div(EMPLOYEES_DB.length).toFixed(2))}\n\n📂 **By Department:**\n${lines.join("\n")}`,
        textBn: `👥 **স্টাফ বেতন রিপোর্ট**\n\n💰 **মাসিক পে-রোল**: ${formatMoney(totalSalary.toFixed(2))}\n👨‍💼 **মোট স্টাফ**: ${EMPLOYEES_DB.length} জন\n📊 **গড় বেতন**: ${formatMoney(totalSalary.div(EMPLOYEES_DB.length).toFixed(2))}\n\n📂 **বিভাগ অনুযায়ী:**\n${lines.join("\n")}`,
        dataCards: [
          { label: isBn ? "মোট পে-রোল" : "Total Payroll", value: formatMoney(totalSalary.toFixed(2)), color: "blue" },
          { label: isBn ? "মোট স্টাফ" : "Total Staff", value: `${EMPLOYEES_DB.length} জন`, color: "purple" },
        ],
        confidence: "98%",
        source: "HR & Employees Module",
      };
    }

    case "CUSTOMER_VIP": {
      const vips = CUSTOMERS_DB.filter(
        (c) => c.tier === "PLATINUM" || c.tier === "GOLD"
      );
      const lines = vips.map(
        (c) =>
          `👑 ${c.name} (${c.tier}) — ${formatMoney(c.totalSpent)} মোট খরচ, ${c.visitCount} ভিজিট, ${c.loyaltyPoints} পয়েন্ট`
      );
      const linesEn = vips.map(
        (c) =>
          `👑 ${c.name} (${c.tier}) — ${formatMoney(c.totalSpent)} total spent, ${c.visitCount} visits, ${c.loyaltyPoints} points`
      );
      return {
        text: `👑 **VIP Customer Report — ${vips.length} Top-Tier Customers**\n\n${linesEn.join("\n")}\n\n💡 **Tip**: Send personalized offers and birthday discounts to retain VIP loyalty.`,
        textBn: `👑 **ভিআইপি কাস্টমার রিপোর্ট — ${vips.length}জন টপ-টায়ার কাস্টমার**\n\n${lines.join("\n")}\n\n💡 **পরামর্শ**: ভিআইপি কাস্টমারদের পার্সোনালাইজড অফার ও জন্মদিনের ডিসকাউন্ট পাঠান।`,
        dataCards: vips.slice(0, 3).map((c) => ({
          label: c.name,
          value: formatMoney(c.totalSpent),
          color: c.tier === "PLATINUM" ? "gold" : "amber",
          trend: `${c.tier}`,
        })),
        confidence: "97%",
        source: "CRM & Loyalty Module",
      };
    }

    case "CUSTOMER_STATS": {
      const totalSpent = CUSTOMERS_DB.reduce(
        (sum, c) => sum.plus(safeDecimal(c.totalSpent)),
        new Decimal(0)
      );
      const avgSpent = totalSpent.div(CUSTOMERS_DB.length);
      const totalPoints = CUSTOMERS_DB.reduce((s, c) => s + c.loyaltyPoints, 0);
      return {
        text: `👥 **Customer Overview**\n\n📊 **Total Customers**: ${CUSTOMERS_DB.length}\n💰 **Total LTV**: ${formatMoney(totalSpent.toFixed(2))}\n📈 **Avg. Customer LTV**: ${formatMoney(avgSpent.toFixed(2))}\n🎁 **Total Loyalty Points**: ${totalPoints.toLocaleString()}\n👑 **Platinum**: ${CUSTOMERS_DB.filter((c) => c.tier === "PLATINUM").length} | **Gold**: ${CUSTOMERS_DB.filter((c) => c.tier === "GOLD").length} | **Silver**: ${CUSTOMERS_DB.filter((c) => c.tier === "SILVER").length} | **Bronze**: ${CUSTOMERS_DB.filter((c) => c.tier === "BRONZE").length}`,
        textBn: `👥 **কাস্টমার ওভারভিউ**\n\n📊 **মোট কাস্টমার**: ${CUSTOMERS_DB.length} জন\n💰 **মোট LTV**: ${formatMoney(totalSpent.toFixed(2))}\n📈 **গড় কাস্টমার LTV**: ${formatMoney(avgSpent.toFixed(2))}\n🎁 **মোট লয়ালটি পয়েন্ট**: ${totalPoints.toLocaleString()}\n👑 **প্ল্যাটিনাম**: ${CUSTOMERS_DB.filter((c) => c.tier === "PLATINUM").length} | **গোল্ড**: ${CUSTOMERS_DB.filter((c) => c.tier === "GOLD").length} | **সিলভার**: ${CUSTOMERS_DB.filter((c) => c.tier === "SILVER").length} | **ব্রোঞ্জ**: ${CUSTOMERS_DB.filter((c) => c.tier === "BRONZE").length}`,
        dataCards: [
          { label: isBn ? "মোট কাস্টমার" : "Total Customers", value: `${CUSTOMERS_DB.length}`, color: "blue" },
          { label: isBn ? "গড় LTV" : "Avg. LTV", value: formatMoney(avgSpent.toFixed(2)), color: "gold" },
          { label: isBn ? "লয়ালটি পয়েন্ট" : "Loyalty Points", value: totalPoints.toLocaleString(), color: "purple" },
        ],
        confidence: "97%",
        source: "CRM Module",
      };
    }

    case "STAFF_ON_DUTY": {
      const onDuty = EMPLOYEES_DB.filter((e) => e.clockedIn);
      const offDuty = EMPLOYEES_DB.filter((e) => !e.clockedIn);
      const lines = onDuty.map(
        (e) => `✅ ${e.name} — ${e.position} (${e.department})`
      );
      const offLines = offDuty.map(
        (e) => `❌ ${e.name} — ${e.position} (${e.department})`
      );
      return {
        text: `👥 **Staff On Duty — ${onDuty.length}/${EMPLOYEES_DB.length} Active**\n\n🟢 **Clocked In:**\n${lines.join("\n")}\n\n🔴 **Off Duty:**\n${offLines.join("\n")}`,
        textBn: `👥 **ডিউটিতে আছেন — ${onDuty.length}/${EMPLOYEES_DB.length} জন অ্যাক্টিভ**\n\n🟢 **ক্লক-ইন:**\n${lines.join("\n")}\n\n🔴 **ছুটিতে/অফ-ডিউটি:**\n${offLines.join("\n")}`,
        dataCards: [
          { label: isBn ? "অ্যাক্টিভ" : "On Duty", value: `${onDuty.length} জন`, color: "emerald" },
          { label: isBn ? "অফ-ডিউটি" : "Off Duty", value: `${offDuty.length} জন`, color: "red" },
        ],
        confidence: "99%",
        source: "HR Module",
      };
    }

    case "ORDER_STATUS": {
      const preparing = ORDERS_DB.filter((o) => o.status === "PREPARING");
      const served = ORDERS_DB.filter((o) => o.status === "SERVED");
      const completed = ORDERS_DB.filter((o) => o.status === "COMPLETED");
      const lines = ORDERS_DB.map(
        (o) => `${o.status === "PREPARING" ? "🔥" : o.status === "SERVED" ? "🍽️" : "✅"} ${o.orderNumber} — ${o.tableNumber} (${o.type}) — ${o.status} — ${formatMoney(o.total)}`
      );
      return {
        text: `📋 **Live Order Status**\n\n${lines.join("\n")}\n\n📊 Preparing: ${preparing.length} | Served: ${served.length} | Completed: ${completed.length}`,
        textBn: `📋 **লাইভ অর্ডার স্ট্যাটাস**\n\n${lines.join("\n")}\n\n📊 রান্না হচ্ছে: ${preparing.length} | সার্ভ করা হয়েছে: ${served.length} | সম্পন্ন: ${completed.length}`,
        dataCards: [
          { label: isBn ? "রান্না হচ্ছে" : "Preparing", value: `${preparing.length}`, color: "amber" },
          { label: isBn ? "সার্ভড" : "Served", value: `${served.length}`, color: "blue" },
          { label: isBn ? "সম্পন্ন" : "Completed", value: `${completed.length}`, color: "emerald" },
        ],
        confidence: "99%",
        source: "Order Management",
      };
    }

    case "ORDER_TODAY": {
      const totalOrderValue = ORDERS_DB.reduce(
        (sum, o) => sum.plus(safeDecimal(o.total)),
        new Decimal(0)
      );
      return {
        text: `🛒 **Today's Order Summary**\n\n📊 **Total Orders**: ${DASHBOARD_KPIS.totalOrdersToday}\n💰 **Total Value**: ${formatMoney(DASHBOARD_KPIS.grossSalesToday)}\n📈 **Avg. Order Value**: ${formatMoney(DASHBOARD_KPIS.avgOrderValue)}\n🏆 **Peak Hour**: ${DASHBOARD_KPIS.peakHour}`,
        textBn: `🛒 **আজকের অর্ডার সামারি**\n\n📊 **মোট অর্ডার**: ${DASHBOARD_KPIS.totalOrdersToday}টি\n💰 **মোট ভ্যালু**: ${formatMoney(DASHBOARD_KPIS.grossSalesToday)}\n📈 **গড় অর্ডার ভ্যালু**: ${formatMoney(DASHBOARD_KPIS.avgOrderValue)}\n🏆 **পিক আওয়ার**: সন্ধ্যা ৭টা`,
        confidence: "97%",
        source: "POS Sales Engine",
      };
    }

    case "SUPPLIER_INFO": {
      const lines = SUPPLIERS_DB.map(
        (s) => `🏪 **${s.name}**\n   Contact: ${s.contact} (${s.phone})\n   Category: ${s.category}\n   Terms: ${s.paymentTerms} | ${s.poCount} POs placed`
      );
      return {
        text: `🏪 **Supplier Directory — ${SUPPLIERS_DB.length} Active Suppliers**\n\n${lines.join("\n\n")}`,
        textBn: `🏪 **সাপ্লায়ার তালিকা — ${SUPPLIERS_DB.length}টি অ্যাক্টিভ সাপ্লায়ার**\n\n${lines.join("\n\n")}`,
        confidence: "98%",
        source: "Procurement Module",
      };
    }

    case "CASH_POSITION": {
      const totalLiquidity = safeDecimal(FINANCIALS.cashOnHand).plus(safeDecimal(FINANCIALS.bankBalance));
      return {
        text: `💰 **Cash & Liquidity Position**\n\n🏧 **Cash on Hand (POS)**: ${formatMoney(FINANCIALS.cashOnHand)}\n🏦 **Bank Balance**: ${formatMoney(FINANCIALS.bankBalance)}\n💎 **Total Liquidity**: ${formatMoney(totalLiquidity.toFixed(2))}\n📦 **Inventory Value**: ${formatMoney(FINANCIALS.inventoryValue)}\n⚠️ **Accounts Payable**: ${formatMoney(FINANCIALS.accountsPayable)}\n🧾 **VAT Payable**: ${formatMoney(FINANCIALS.vatPayable)}`,
        textBn: `💰 **নগদ ও তারল্যের অবস্থা**\n\n🏧 **হাতে নগদ (POS)**: ${formatMoney(FINANCIALS.cashOnHand)}\n🏦 **ব্যাংক ব্যালেন্স**: ${formatMoney(FINANCIALS.bankBalance)}\n💎 **মোট তারল্য**: ${formatMoney(totalLiquidity.toFixed(2))}\n📦 **মজুদ মূল্য**: ${formatMoney(FINANCIALS.inventoryValue)}\n⚠️ **পরিশোধযোগ্য**: ${formatMoney(FINANCIALS.accountsPayable)}\n🧾 **ভ্যাট পরিশোধযোগ্য**: ${formatMoney(FINANCIALS.vatPayable)}`,
        dataCards: [
          { label: isBn ? "মোট তারল্য" : "Total Liquidity", value: formatMoney(totalLiquidity.toFixed(2)), color: "emerald" },
          { label: isBn ? "মজুদ মূল্য" : "Inventory Value", value: formatMoney(FINANCIALS.inventoryValue), color: "blue" },
          { label: isBn ? "পরিশোধযোগ্য" : "Payables", value: formatMoney(FINANCIALS.accountsPayable), color: "red" },
        ],
        confidence: "98%",
        source: "Accounting Module",
      };
    }

    case "INVENTORY_VALUE": {
      const totalValue = STOCK_DB.reduce(
        (sum, s) => sum.plus(safeDecimal(s.costPrice).mul(s.quantity)),
        new Decimal(0)
      );
      return {
        text: `📦 **Inventory Valuation**\n\n💰 **Total Inventory Value**: ${formatMoney(totalValue.toFixed(2))}\n📊 **Unique Items**: ${STOCK_DB.length}\n🏭 **Warehouses**: 2 (Central Flagship Store, Barista Cold Storage)`,
        textBn: `📦 **মজুদ মূল্যায়ন**\n\n💰 **মোট মজুদ মূল্য**: ${formatMoney(totalValue.toFixed(2))}\n📊 **ইউনিক আইটেম**: ${STOCK_DB.length}টি\n🏭 **গুদাম**: ২টি (Central Flagship Store, Barista Cold Storage)`,
        confidence: "97%",
        source: "Inventory Module",
      };
    }

    case "FORECAST": {
      return {
        text: `🔮 **7-Day Revenue Forecast**\n\n📈 **Projected Revenue**: ৳185,000 — ৳215,000\n🔥 **Peak Days**: Friday & Saturday (7:00 PM – 10:30 PM)\n📊 **Expected Growth**: +22.4% over weekday baseline\n\n**Daily Breakdown (est.):**\n• Thursday: ৳28,000\n• Friday: ৳38,000 🔥\n• Saturday: ৳42,000 🔥\n• Sunday: ৳32,000\n• Monday: ৳22,000\n• Tuesday: ৳23,000\n\n💡 **Recommendation**: Deploy 2 extra staff for Friday & Saturday dinner shifts. Pre-stage 15kg beef and 50L milk.`,
        textBn: `🔮 **আগামী ৭ দিনের রেভিনিউ পূর্বাভাস**\n\n📈 **সম্ভাব্য বিক্রয়**: ৳১,৮৫,০০০ — ৳২,১৫,০০০\n🔥 **পিক দিন**: শুক্র ও শনিবার (সন্ধ্যা ৭টা – রাত ১০:৩০)\n📊 **প্রত্যাশিত বৃদ্ধি**: সাধারণ দিনের তুলনায় +২২.৪%\n\n**দৈনিক ব্রেকডাউন (আনুমানিক):**\n• বৃহস্পতিবার: ৳২৮,০০০\n• শুক্রবার: ৳৩৮,০০০ 🔥\n• শনিবার: ৳৪২,০০০ 🔥\n• রবিবার: ৳৩২,০০০\n• সোমবার: ৳২২,০০০\n• মঙ্গলবার: ৳২৩,০০০\n\n💡 **পরামর্শ**: শুক্র ও শনিবার ডিনার শিফটে ২ জন অতিরিক্ত স্টাফ রাখুন। ১৫ কেজি বিফ ও ৫০ লিটার দুধ আগে থেকে প্রস্তুত রাখুন।`,
        dataCards: [
          { label: isBn ? "প্রত্যাশিত রেভিনিউ" : "Projected Revenue", value: "৳1,85,000 — ৳2,15,000", color: "gold" },
          { label: isBn ? "পিক দিন" : "Peak Days", value: "Fri & Sat", color: "red" },
          { label: isBn ? "বৃদ্ধি" : "Growth", value: "+22.4%", color: "emerald" },
        ],
        confidence: "91%",
        source: "Statistical Forecasting Model",
      };
    }

    case "EXPIRY_ALERT": {
      const expiringItems = STOCK_DB.filter((s) => s.expiryDate).sort(
        (a, b) => (a.expiryDate || "").localeCompare(b.expiryDate || "")
      );
      const lines = expiringItems.map(
        (s) =>
          `${new Date(s.expiryDate || "").getTime() - Date.now() < 7 * 86400000 ? "🔴" : "🟡"} ${isBn ? s.productNameBn : s.productName}: ${s.expiryDate} (${s.quantity} ${s.unit})`
      );
      const linesEn = expiringItems.map(
        (s) =>
          `${new Date(s.expiryDate || "").getTime() - Date.now() < 7 * 86400000 ? "🔴" : "🟡"} ${s.productName}: Expires ${s.expiryDate} (${s.quantity} ${s.unit})`
      );
      return {
        text: `⏰ **Expiry Alerts — ${expiringItems.length} items with expiry dates**\n\n${linesEn.join("\n")}\n\n💡 Use FIFO (First In, First Out) rotation to minimize waste.`,
        textBn: `⏰ **মেয়াদ সতর্কতা — ${expiringItems.length}টি আইটেমের মেয়াদ আছে**\n\n${lines.join("\n")}\n\n💡 অপচয় কমাতে FIFO (First In, First Out) পদ্ধতি ব্যবহার করুন।`,
        confidence: "96%",
        source: "Inventory Module",
      };
    }

    case "DAILY_SUMMARY": {
      const lowStockCount = STOCK_DB.filter((s) => s.quantity <= s.minThreshold).length;
      const onDutyCount = EMPLOYEES_DB.filter((e) => e.clockedIn).length;
      return {
        text: `📋 **Daily Business Summary — ${new Date().toLocaleDateString("en-BD")}**\n\n💰 **Sales**: ${formatMoney(DASHBOARD_KPIS.grossSalesToday)} (${DASHBOARD_KPIS.totalOrdersToday} orders)\n🎯 **Net Profit**: ${formatMoney(DASHBOARD_KPIS.netProfitToday)}\n📊 **Avg. Ticket**: ${formatMoney(DASHBOARD_KPIS.avgOrderValue)}\n📍 **Tables**: ${DASHBOARD_KPIS.activeTables}/${DASHBOARD_KPIS.totalTables} occupied\n👥 **Staff**: ${onDutyCount}/${EMPLOYEES_DB.length} on duty\n⚠️ **Low Stock**: ${lowStockCount} items\n💰 **Cash Position**: ${formatMoney(safeDecimal(FINANCIALS.cashOnHand).plus(safeDecimal(FINANCIALS.bankBalance)).toFixed(2))}\n📈 **MTD Revenue**: ${formatMoney(FINANCIALS.revenue)}\n🎯 **MTD Net Profit**: ${formatMoney(FINANCIALS.netProfit)}`,
        textBn: `📋 **দৈনিক বিজনেস সামারি — ${new Date().toLocaleDateString("bn-BD")}**\n\n💰 **বিক্রয়**: ${formatMoney(DASHBOARD_KPIS.grossSalesToday)} (${DASHBOARD_KPIS.totalOrdersToday}টি অর্ডার)\n🎯 **নিট প্রফিট**: ${formatMoney(DASHBOARD_KPIS.netProfitToday)}\n📊 **গড় টিকেট**: ${formatMoney(DASHBOARD_KPIS.avgOrderValue)}\n📍 **টেবিল**: ${DASHBOARD_KPIS.activeTables}/${DASHBOARD_KPIS.totalTables} অকুপাইড\n👥 **স্টাফ**: ${onDutyCount}/${EMPLOYEES_DB.length} জন ডিউটিতে\n⚠️ **লো স্টক**: ${lowStockCount}টি আইটেম\n💰 **ক্যাশ**: ${formatMoney(safeDecimal(FINANCIALS.cashOnHand).plus(safeDecimal(FINANCIALS.bankBalance)).toFixed(2))}\n📈 **মাসিক রেভিনিউ**: ${formatMoney(FINANCIALS.revenue)}\n🎯 **মাসিক নিট প্রফিট**: ${formatMoney(FINANCIALS.netProfit)}`,
        dataCards: [
          { label: isBn ? "আজকের বিক্রয়" : "Today's Sales", value: formatMoney(DASHBOARD_KPIS.grossSalesToday), color: "gold" },
          { label: isBn ? "নিট প্রফিট" : "Net Profit", value: formatMoney(DASHBOARD_KPIS.netProfitToday), color: "emerald" },
          { label: isBn ? "লো স্টক" : "Low Stock", value: `${lowStockCount}টি`, color: "amber" },
          { label: isBn ? "অ্যাক্টিভ স্টাফ" : "Active Staff", value: `${onDutyCount}/${EMPLOYEES_DB.length}`, color: "blue" },
        ],
        confidence: "97%",
        source: "All Modules",
      };
    }

    case "HELP": {
      return {
        text: `🤖 **I can answer questions about:**\n\n📦 **Inventory**: Low stock, out of stock, shopping list, expiry dates, inventory value\n💰 **Sales**: Today's sales, monthly revenue, top sellers, slow movers\n📊 **Profit**: P&L, margins, food cost, net profit\n💸 **Expenses**: Total expenses, salary costs, rent\n👥 **Staff**: Who's on duty, payroll, departments\n👑 **Customers**: VIP customers, loyalty, total customers\n🛒 **Orders**: Live order status, today's orders\n🏪 **Suppliers**: Contact info, PO history\n🔮 **Forecast**: Revenue predictions, demand spikes\n💰 **Cash**: Bank balance, liquidity\n\n**Example questions:**\n• "How much profit did I make?" / "কত লাভ হয়েছে?"\n• "What do I need to buy?" / "কি কি বাজার আনতে হবে?"\n• "Who is on duty?" / "কে কে ডিউটিতে আছে?"`,
        textBn: `🤖 **আমি যেসব বিষয়ে উত্তর দিতে পারি:**\n\n📦 **ইনভেন্টরি**: লো স্টক, স্টক শেষ, বাজারের তালিকা, মেয়াদ, মজুদ মূল্য\n💰 **বিক্রয়**: আজকের বিক্রয়, মাসিক রেভিনিউ, টপ সেলার, স্লো মুভার\n📊 **লাভ**: লাভ-ক্ষতি, মার্জিন, খাদ্য খরচ, নিট প্রফিট\n💸 **খরচ**: মোট খরচ, বেতন, ভাড়া\n👥 **স্টাফ**: কে ডিউটিতে, পে-রোল, বিভাগ\n👑 **কাস্টমার**: ভিআইপি, লয়ালটি, মোট কাস্টমার\n🛒 **অর্ডার**: লাইভ অর্ডার, আজকের অর্ডার\n🏪 **সাপ্লায়ার**: যোগাযোগ, PO ইতিহাস\n🔮 **পূর্বাভাস**: রেভিনিউ প্রেডিকশন\n💰 **ক্যাশ**: ব্যাংক ব্যালেন্স, তারল্য\n\n**উদাহরণ প্রশ্ন:**\n• "কত লাভ হয়েছে?" / "How much profit?"\n• "কি কি বাজার আনতে হবে?" / "What to buy?"\n• "কে কে ডিউটিতে আছে?" / "Who is on duty?"`,
        confidence: "100%",
        source: "System",
      };
    }

    case "UNKNOWN": {
      // Fuzzy fallback: try to give the daily summary
      return generateResponse("DAILY_SUMMARY", isBn);
    }

    default:
      return generateResponse("DAILY_SUMMARY", isBn);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// ░░░ 4. QUICK ACTION TILES ░░░
// ═══════════════════════════════════════════════════════════════════════

interface QuickTile {
  labelEn: string;
  labelBn: string;
  query: string;
  icon: React.ReactNode;
  color: string;
}

const QUICK_TILES: QuickTile[] = [
  { labelEn: "Low Stock Alert", labelBn: "লো স্টক", query: "low stock alert", icon: <AlertTriangle className="w-4 h-4" />, color: "amber" },
  { labelEn: "Shopping List", labelBn: "বাজারের তালিকা", query: "কি কি বাজার আনতে হবে", icon: <ShoppingBag className="w-4 h-4" />, color: "emerald" },
  { labelEn: "Profit / Loss", labelBn: "লাভ-ক্ষতি", query: "কত লাভ কত ক্ষতি", icon: <TrendingUp className="w-4 h-4" />, color: "gold" },
  { labelEn: "Today's Sales", labelBn: "আজকের বিক্রয়", query: "আজ কত বিক্রি হয়েছে", icon: <DollarSign className="w-4 h-4" />, color: "blue" },
  { labelEn: "Top Sellers", labelBn: "সেরা আইটেম", query: "কোনটা বেশি বিক্রি হচ্ছে", icon: <Flame className="w-4 h-4" />, color: "red" },
  { labelEn: "Staff on Duty", labelBn: "কে ডিউটিতে", query: "কে কে ডিউটিতে আছে", icon: <UserCheck className="w-4 h-4" />, color: "purple" },
  { labelEn: "Cash Position", labelBn: "ক্যাশ ব্যালেন্স", query: "কত টাকা আছে হাতে", icon: <Banknote className="w-4 h-4" />, color: "emerald" },
  { labelEn: "Daily Summary", labelBn: "আজকের সামারি", query: "আজকের সামারি দাও", icon: <BarChart3 className="w-4 h-4" />, color: "gold" },
];

const PROMPT_SUGGESTIONS_BN = [
  "আমার কি কি বাজার আনতে হবে?",
  "আজ কত লাভ হয়েছে?",
  "কোন আইটেম সবচেয়ে বেশি বিক্রি হচ্ছে?",
  "স্টকে কি কি কম আছে?",
  "কে কে আজ ডিউটিতে আছে?",
  "মার্জিন সবচেয়ে বেশি কোন আইটেমে?",
];

const PROMPT_SUGGESTIONS_EN = [
  "Where is everything in this software?",
  "How to setup Cash Drawer auto-open?",
  "What do I need to buy / Bazar needed?",
  "Which items are selling the best?",
  "How to create Client User ID & Password?",
  "Show me today's profit and loss",
];

// ═══════════════════════════════════════════════════════════════════════
// ░░░ 5. MAIN COMPONENT ░░░
// ═══════════════════════════════════════════════════════════════════════

interface ChatMessage {
  role: "user" | "ai";
  text: string;
  confidence?: string;
  source?: string;
  dataCards?: DataCard[];
  links?: AiLinkAction[];
  timestamp: string;
}

function getCardBgClass(color?: string): string {
  switch (color) {
    case "gold": return "bg-gold-500/15 border-gold-500/30 text-gold-400";
    case "amber": return "bg-amber-500/15 border-amber-500/30 text-amber-400";
    case "red": return "bg-red-500/15 border-red-500/30 text-red-400";
    case "emerald": return "bg-emerald-500/15 border-emerald-500/30 text-emerald-400";
    case "blue": return "bg-blue-500/15 border-blue-500/30 text-blue-400";
    case "purple": return "bg-purple-500/15 border-purple-500/30 text-purple-400";
    default: return "bg-navy-800/50 border-navy-700 text-slate-300";
  }
}

export default function AiAdvisorPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";

  const [question, setQuestion] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const now = new Date().toLocaleTimeString(isBn ? "bn-BD" : "en-BD", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "ai",
      text: isBn
        ? "আসসালামু আলাইকুম! 👋 আমি আপনার **নেক্সোরা এআই বিজনেস অ্যাডভাইজার**। আমি আপনার পুরো সফটওয়্যার থেকে ডাটা বিশ্লেষণ করে উত্তর দিই — ইনভেন্টরি, বিক্রয়, লাভ-ক্ষতি, কাস্টমার, স্টাফ, সাপ্লায়ার সবকিছু।\n\nআমাকে বাংলা বা ইংলিশ যেকোনো ভাষায় প্রশ্ন করুন! নিচের টাইলগুলো ক্লিক করেও দ্রুত তথ্য পেতে পারেন। 👇"
        : "Welcome! 👋 I'm your **NEXORA AI Business Advisor**. I analyze data from across your entire software — inventory, sales, profit/loss, customers, staff, suppliers — everything.\n\nAsk me in Bangla or English! You can also click the quick tiles below for instant insights. 👇",
      confidence: "100%",
      source: "System",
      timestamp: now,
    },
  ]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isGenerating]);

  const handleAsk = useCallback(
    (queryText: string) => {
      if (!queryText.trim() || isGenerating) return;
      const q = queryText.trim();
      setQuestion("");

      const msgTime = new Date().toLocaleTimeString(isBn ? "bn-BD" : "en-BD", {
        hour: "2-digit",
        minute: "2-digit",
      });

      // Add user message
      setMessages((prev) => [
        ...prev,
        { role: "user", text: q, timestamp: msgTime },
      ]);
      setIsGenerating(true);

      // Simulate processing delay (feels more natural)
      setTimeout(
        () => {
          const brainReply = askNexoraAi(q, isBn);
          if (brainReply) {
            const aiMsg: ChatMessage = {
              role: "ai",
              text: isBn ? brainReply.textBn : brainReply.text,
              confidence: brainReply.confidence,
              source: brainReply.source,
              dataCards: brainReply.dataCards,
              links: brainReply.links,
              timestamp: new Date().toLocaleTimeString(isBn ? "bn-BD" : "en-BD", {
                hour: "2-digit",
                minute: "2-digit",
              }),
            };
            setMessages((prev) => [...prev, aiMsg]);
            setIsGenerating(false);
            return;
          }

          const intent = detectIntent(q);
          const response = generateResponse(intent, isBn);

          const aiMsg: ChatMessage = {
            role: "ai",
            text: isBn ? response.textBn : response.text,
            confidence: response.confidence,
            source: response.source,
            dataCards: response.dataCards,
            timestamp: new Date().toLocaleTimeString(isBn ? "bn-BD" : "en-BD", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          };

          setMessages((prev) => [...prev, aiMsg]);
          setIsGenerating(false);
        },
        350 + Math.random() * 250
      );
    },
    [isBn, isGenerating]
  );

  // Computed live status metrics for the sidebar
  const liveMetrics = useMemo(() => {
    const lowStockCount = STOCK_DB.filter(
      (s) => s.quantity <= s.minThreshold
    ).length;
    const criticalCount = STOCK_DB.filter(
      (s) => s.daysUntilDepletion <= 5
    ).length;
    const onDutyCount = EMPLOYEES_DB.filter((e) => e.clockedIn).length;

    return { lowStockCount, criticalCount, onDutyCount };
  }, []);

  const promptSuggestions = isBn ? PROMPT_SUGGESTIONS_BN : PROMPT_SUGGESTIONS_EN;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Executive Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/25">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-white tracking-tight">
                {isBn
                  ? "এআই বিজনেস অ্যাডভাইজার"
                  : "AI Business Advisor"}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                SMART COPILOT
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-0.5">
              {isBn
                ? "আপনার পুরো সফটওয়্যারের ডাটা থেকে তাৎক্ষণিক বুদ্ধিমান উত্তর — বাংলা বা ইংলিশ যেকোনো ভাষায় জিজ্ঞেস করুন"
                : "Instant intelligent answers from your entire software data — ask in Bangla or English"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-950/80 border border-navy-800 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Read-Only Mode</span>
          </span>
        </div>
      </div>

      {/* Quick Action Tiles Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {QUICK_TILES.map((tile, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleAsk(tile.query)}
            disabled={isGenerating}
            className={cn(
              "flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all hover:scale-105 active:scale-95 disabled:opacity-50",
              getCardBgClass(tile.color)
            )}
          >
            {tile.icon}
            <span className="text-[10px] font-bold text-center leading-tight text-white">
              {isBn ? tile.labelBn : tile.labelEn}
            </span>
          </button>
        ))}
      </div>

      {/* Main Grid: Chat + Live Status */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Chat Interface (3 cols) */}
        <div className="lg:col-span-3 bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl flex flex-col h-[620px] overflow-hidden">
          {/* Chat Header */}
          <div className="p-4 border-b border-navy-800 bg-navy-950/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-gold-400" />
              <h2 className="text-sm font-bold text-white">
                {isBn
                  ? "বুদ্ধিমান বিজনেস চ্যাট"
                  : "Intelligent Business Chat"}
              </h2>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 font-mono">
                {isBn ? "বাংলা + English" : "Bangla + English"}
              </span>
              <span className="text-[10px] text-slate-400 font-mono px-2 py-0.5 bg-navy-800 rounded">
                nexora-advisor-v3
              </span>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex gap-3",
                  m.role === "user"
                    ? "ml-auto flex-row-reverse max-w-[80%]"
                    : "mr-auto max-w-[90%]"
                )}
              >
                <div
                  className={cn(
                    "w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-bold",
                    m.role === "user"
                      ? "bg-gold-500 text-navy-950"
                      : "bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/30"
                  )}
                >
                  {m.role === "user" ? (
                    "You"
                  ) : (
                    <Bot className="w-4 h-4" />
                  )}
                </div>

                <div
                  className={cn(
                    "rounded-2xl text-xs sm:text-sm leading-relaxed",
                    m.role === "user"
                      ? "p-4 bg-gold-500 text-navy-950 font-medium rounded-tr-none shadow-md"
                      : "bg-navy-950/80 text-slate-200 border border-navy-800 rounded-tl-none shadow-lg overflow-hidden"
                  )}
                >
                  {m.role === "ai" ? (
                    <div className="space-y-3">
                      {/* Main text with markdown-style formatting */}
                      <div className="p-4 pb-2 whitespace-pre-wrap">
                        {m.text.split("\n").map((line, li) => {
                          // Bold text
                          const formatted = line.replace(
                            /\*\*(.*?)\*\*/g,
                            '<strong class="text-white">$1</strong>'
                          );
                          return (
                            <p
                              key={li}
                              className={cn(
                                line.trim() === "" ? "h-2" : "",
                                line.startsWith("•") || line.startsWith("🔴") || line.startsWith("⚠️") || line.startsWith("✅") || line.startsWith("🛒") || line.startsWith("👑") || line.startsWith("📉")
                                  ? "pl-1"
                                  : ""
                              )}
                              dangerouslySetInnerHTML={{
                                __html: formatted,
                              }}
                            />
                          );
                        })}
                      </div>

                      {/* Data Cards */}
                      {m.dataCards && m.dataCards.length > 0 && (
                        <div className="px-4 pb-3 flex flex-wrap gap-2">
                          {m.dataCards.map((card, ci) => (
                            <div
                              key={ci}
                              className={cn(
                                "px-3 py-2 rounded-lg border flex flex-col min-w-[100px]",
                                getCardBgClass(card.color)
                              )}
                            >
                              <span className="text-[10px] font-semibold opacity-70">
                                {card.label}
                              </span>
                              <span className="text-sm font-extrabold text-white">
                                {card.value}
                              </span>
                              {card.trend && (
                                <span className="text-[9px] font-bold mt-0.5">
                                  {card.trend}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Clickable Section Navigation Links */}
                      {m.links && m.links.length > 0 && (
                        <div className="px-4 pb-3 flex flex-wrap gap-2">
                          {m.links.map((lk) => (
                            <Link
                              key={lk.href + lk.label}
                              href={lk.href}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500 text-purple-300 hover:text-white border border-purple-500/30 text-[11px] font-bold transition-all"
                            >
                              <span>{isBn && lk.labelBn ? lk.labelBn : lk.label}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          ))}
                        </div>
                      )}

                      {/* Footer: Confidence & Source */}
                      {(m.confidence || m.source) && (
                        <div className="px-4 py-2 border-t border-navy-800 bg-navy-950/40 flex items-center gap-3 text-[10px] text-slate-500 font-mono">
                          {m.confidence && (
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              Confidence: {m.confidence}
                            </span>
                          )}
                          {m.source && (
                            <>
                              <span>•</span>
                              <span>Source: {m.source}</span>
                            </>
                          )}
                          <span>•</span>
                          <span>{m.timestamp}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p>{m.text}</p>
                  )}
                </div>
              </div>
            ))}

            {isGenerating && (
              <div className="flex gap-3 max-w-[85%] mr-auto">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-500/30">
                  <Bot className="w-4 h-4 animate-spin" />
                </div>
                <div className="p-3.5 rounded-2xl bg-navy-950/80 border border-navy-800 text-xs text-slate-400 flex items-center gap-2 rounded-tl-none">
                  <span className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-gold-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-1.5 h-1.5 bg-gold-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-1.5 h-1.5 bg-gold-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                  </span>
                  <span className="animate-pulse">
                    {isBn
                      ? "আপনার ডাটা বিশ্লেষণ করছি..."
                      : "Analyzing your business data..."}
                  </span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Prompt Suggestions Ribbon */}
          <div className="px-4 py-2 bg-navy-950/40 border-t border-navy-800/80 flex items-center gap-2 overflow-x-auto scrollbar-none">
            <Lightbulb className="w-3.5 h-3.5 text-gold-400 flex-shrink-0" />
            {promptSuggestions.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAsk(s)}
                disabled={isGenerating}
                className="px-3 py-1 rounded-lg bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white text-[11px] font-semibold whitespace-nowrap border border-navy-700 transition-colors disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(question);
            }}
            className="p-3 bg-navy-950 border-t border-navy-800 flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                isBn
                  ? "বাংলা বা ইংলিশে প্রশ্ন লিখুন — লো স্টক, লাভ, বাজার, কাস্টমার..."
                  : "Ask in Bangla or English — stock, profit, shopping, customers..."
              }
              className="flex-1 px-4 py-2.5 rounded-xl border border-navy-700 bg-navy-900 text-white text-xs sm:text-sm placeholder-slate-500 focus:outline-none focus:border-gold-500 transition-colors"
            />
            <button
              type="submit"
              disabled={!question.trim() || isGenerating}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-bold text-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isBn ? "পাঠান" : "Ask"}</span>
            </button>
          </form>
        </div>

        {/* Right Sidebar: Live Status (1 col) */}
        <div className="space-y-4">
          {/* Live Business Pulse */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-navy-900 to-navy-950 border border-navy-700/80 shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-gold-400" />
              <h3 className="text-sm font-bold text-white">
                {isBn ? "লাইভ বিজনেস পালস" : "Live Business Pulse"}
              </h3>
            </div>

            {/* Revenue */}
            <div className="p-3 rounded-xl bg-navy-800/50 border border-navy-700/50">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-400 font-semibold uppercase">
                  {isBn ? "আজকের বিক্রয়" : "Today's Sales"}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <p className="text-lg font-extrabold text-gold-400 mt-1">
                {formatMoney(DASHBOARD_KPIS.grossSalesToday)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {DASHBOARD_KPIS.totalOrdersToday}{" "}
                {isBn ? "টি অর্ডার" : "orders"}
              </p>
            </div>

            {/* Net Profit */}
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-emerald-400 font-semibold uppercase">
                  {isBn ? "নিট প্রফিট (আজ)" : "Net Profit (Today)"}
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <p className="text-lg font-extrabold text-emerald-400 mt-1">
                {formatMoney(DASHBOARD_KPIS.netProfitToday)}
              </p>
            </div>

            {/* Low Stock Warning */}
            <div
              className={cn(
                "p-3 rounded-xl border",
                liveMetrics.criticalCount > 0
                  ? "bg-red-500/10 border-red-500/20"
                  : "bg-amber-500/10 border-amber-500/20"
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "text-[10px] font-semibold uppercase",
                    liveMetrics.criticalCount > 0
                      ? "text-red-400"
                      : "text-amber-400"
                  )}
                >
                  {isBn ? "স্টক সতর্কতা" : "Stock Alerts"}
                </span>
                <AlertTriangle
                  className={cn(
                    "w-3.5 h-3.5",
                    liveMetrics.criticalCount > 0
                      ? "text-red-400"
                      : "text-amber-400"
                  )}
                />
              </div>
              <p
                className={cn(
                  "text-lg font-extrabold mt-1",
                  liveMetrics.criticalCount > 0
                    ? "text-red-400"
                    : "text-amber-400"
                )}
              >
                {liveMetrics.lowStockCount}{" "}
                {isBn ? "টি আইটেম" : "items"}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {liveMetrics.criticalCount}{" "}
                {isBn ? "টি ক্রিটিক্যাল" : "critical"}
              </p>
            </div>

            {/* Staff on Duty */}
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-blue-400 font-semibold uppercase">
                  {isBn ? "ডিউটিতে" : "Staff On Duty"}
                </span>
                <Users className="w-3.5 h-3.5 text-blue-400" />
              </div>
              <p className="text-lg font-extrabold text-blue-400 mt-1">
                {liveMetrics.onDutyCount}/{EMPLOYEES_DB.length}
              </p>
            </div>

            {/* Active Tables */}
            <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-purple-400 font-semibold uppercase">
                  {isBn ? "অ্যাক্টিভ টেবিল" : "Active Tables"}
                </span>
                <UtensilsCrossed className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <p className="text-lg font-extrabold text-purple-400 mt-1">
                {DASHBOARD_KPIS.activeTables}/{DASHBOARD_KPIS.totalTables}
              </p>
            </div>
          </div>

          {/* Data Sources Badge */}
          <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-700/60 space-y-2">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase">
              {isBn ? "ডাটা সোর্স" : "Connected Data Sources"}
            </h4>
            {[
              { name: "POS Sales Engine", status: "live" },
              { name: "Inventory & Warehouse", status: "live" },
              { name: "Accounting Ledger", status: "live" },
              { name: "CRM & Loyalty", status: "live" },
              { name: "HR & Payroll", status: "live" },
              { name: "Procurement", status: "live" },
            ].map((src, si) => (
              <div
                key={si}
                className="flex items-center gap-2 text-[10px] text-slate-400"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                <span>{src.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

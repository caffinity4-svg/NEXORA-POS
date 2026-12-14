"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  ClipboardList,
  Search,
  Filter,
  Printer,
  Ban,
  Clock,
  DollarSign,
  TrendingUp,
  CreditCard,
  Banknote,
  Smartphone,
  Eye,
  CheckCircle2,
  AlertCircle,
  X,
  RotateCcw,
  Building,
  User,
  UtensilsCrossed,
  Trash2,
  Download,
} from "lucide-react";
import { api } from "@/lib/api";
import { STORAGE_KEYS, loadCollection, saveCollection } from "@/lib/local-store";
import { downloadCsvFile } from "@/lib/recipe-deduction";
import { formatMoney, cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { ReceiptModal, type ReceiptPayload } from "@/components/pos/receipt-modal";

interface OrderListItem {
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
  cashierName?: string;
  items: Array<{
    id: string;
    quantity: string;
    unitPrice: string;
    total: string;
    product: { name: string };
  }>;
  payments: Array<{ id: string; method: string; amount: string; status: string }>;
}

const DEMO_ORDERS: OrderListItem[] = [
  {
    id: "ord-1092",
    orderNumber: "ORD-20261126-1092",
    type: "DINE_IN",
    tableNumber: "T-04 (Corner)",
    status: "PREPARING",
    subtotal: "3600.00",
    discountAmount: "0.00",
    taxAmount: "180.00",
    total: "3780.00",
    paidAmount: "3780.00",
    createdAt: "Today, 11:42 AM",
    cashierName: "Arif Rahman",
    items: [
      { id: "i-1", quantity: "2", unitPrice: "1350.00", total: "2700.00", product: { name: "Prime Angus Beef Ribeye" } },
      { id: "i-2", quantity: "2", unitPrice: "290.00", total: "580.00", product: { name: "Truffle Parmesan Hand-Cut Fries" } },
      { id: "i-3", quantity: "1", unitPrice: "320.00", total: "320.00", product: { name: "Signature Caramel Macchiato" } },
    ],
    payments: [{ id: "p-1", method: "CARD", amount: "3780.00", status: "COMPLETED" }],
  },
  {
    id: "ord-1091",
    orderNumber: "ORD-20261126-1091",
    type: "TAKEAWAY",
    tableNumber: "Counter",
    status: "COMPLETED",
    subtotal: "940.00",
    discountAmount: "50.00",
    taxAmount: "44.50",
    total: "934.50",
    paidAmount: "1000.00",
    createdAt: "Today, 11:28 AM",
    cashierName: "Fatima R.",
    items: [
      { id: "i-4", quantity: "2", unitPrice: "320.00", total: "640.00", product: { name: "Signature Caramel Macchiato" } },
      { id: "i-5", quantity: "1", unitPrice: "190.00", total: "190.00", product: { name: "French Butter Croissant" } },
    ],
    payments: [{ id: "p-2", method: "CASH", amount: "934.50", status: "COMPLETED" }],
  },
  {
    id: "ord-1090",
    orderNumber: "ORD-20261126-1090",
    type: "DINE_IN",
    tableNumber: "T-09",
    status: "COMPLETED",
    subtotal: "2480.00",
    discountAmount: "124.00",
    taxAmount: "117.80",
    total: "2473.80",
    paidAmount: "2473.80",
    createdAt: "Today, 10:54 AM",
    cashierName: "Arif Rahman",
    items: [
      { id: "i-6", quantity: "1", unitPrice: "1480.00", total: "1480.00", product: { name: "Grilled Norwegian Salmon" } },
      { id: "i-7", quantity: "1", unitPrice: "450.00", total: "450.00", product: { name: "Classic Caesar Bowl with Chicken" } },
      { id: "i-8", quantity: "2", unitPrice: "280.00", total: "560.00", product: { name: "Artisan Iced Flat White" } },
    ],
    payments: [{ id: "p-3", method: "BKASH", amount: "2473.80", status: "COMPLETED" }],
  },
  {
    id: "ord-1089",
    orderNumber: "ORD-20261126-1089",
    type: "DELIVERY",
    tableNumber: "Delivery Rider",
    status: "COMPLETED",
    subtotal: "2150.00",
    discountAmount: "0.00",
    taxAmount: "107.50",
    total: "2257.50",
    paidAmount: "2257.50",
    createdAt: "Today, 10:15 AM",
    cashierName: "Fatima R.",
    items: [
      { id: "i-9", quantity: "3", unitPrice: "480.00", total: "1440.00", product: { name: "Artisan Sourdough Sandwich" } },
      { id: "i-10", quantity: "2", unitPrice: "350.00", total: "700.00", product: { name: "Matcha Latte (Kyoto Grade)" } },
    ],
    payments: [{ id: "p-4", method: "NAGAD", amount: "2257.50", status: "COMPLETED" }],
  },
];

export default function OrdersPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [openingBalance, setOpeningBalance] = useState("5000");
  const [closingBalance, setClosingBalance] = useState("");
  const [activeReceipt, setActiveReceipt] = useState<ReceiptPayload | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderListItem | null>(null);

  // Shift status
  const [isShiftOpen, setIsShiftOpen] = useState(true);
  const [shiftStart, setShiftStart] = useState("09:00 AM");

  const { data: apiOrders } = useQuery({
    queryKey: ["orders", statusFilter],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: OrderListItem[] }>("/api/v1/orders", {
        params: { status: statusFilter !== "ALL" ? statusFilter : undefined },
      });
      return data.data;
    },
    retry: false,
  });

  const [localOrders, setLocalOrders] = useState<OrderListItem[]>([]);

  useEffect(() => {
    setLocalOrders(loadCollection<OrderListItem>(STORAGE_KEYS.ORDERS, DEMO_ORDERS));
  }, []);

  const orders = apiOrders && apiOrders.length > 0 ? apiOrders : localOrders;

  const handleVoidOrder = (id: string, orderNumber: string) => {
    setLocalOrders((prev) => {
      const updated = prev.map((o) => (o.id === id ? { ...o, status: "VOIDED" as const } : o));
      saveCollection(STORAGE_KEYS.ORDERS, updated);
      return updated;
    });
    toast.success(isBn ? `অর্ডার ${orderNumber} বাতিল (VOID) করা হয়েছে` : `Order ${orderNumber} voided`);
  };

  const handleDeleteOrder = (id: string, orderNumber: string) => {
    setLocalOrders((prev) => {
      const updated = prev.filter((o) => o.id !== id);
      saveCollection(STORAGE_KEYS.ORDERS, updated);
      return updated;
    });
    toast.success(isBn ? `অর্ডার ${orderNumber} ডিলিট করা হয়েছে` : `Order ${orderNumber} deleted`);
  };

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === "ALL" || o.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      o.orderNumber.toLowerCase().includes(q) ||
      (o.tableNumber && o.tableNumber.toLowerCase().includes(q)) ||
      (o.cashierName && o.cashierName.toLowerCase().includes(q));
    return matchesStatus && matchesSearch;
  });

  const openReceiptForOrder = (order: OrderListItem) => {
    setActiveReceipt({
      businessName: "THE ARTISAN CAFE & LOUNGE",
      branchName: "Dhanmondi Flagship",
      orderNumber: order.orderNumber,
      receiptNumber: `RCP-${order.orderNumber.replace("ORD-", "")}`,
      orderType: order.type,
      items: order.items.map((i) => ({
        name: i.product.name,
        qty: Number(i.quantity),
        unitPrice: i.unitPrice,
        total: i.total,
      })),
      subtotal: order.subtotal,
      discount: order.discountAmount,
      tax: order.taxAmount,
      total: order.total,
      paid: order.paidAmount,
      change: "0.00",
      method: order.payments[0]?.method ?? "CASH",
      issuedAt: new Date().toISOString(),
    });
  };

  const handleToggleShift = () => {
    if (isShiftOpen) {
      if (!closingBalance) {
        toast.error(isBn ? "ক্যাশের পরিমাণ লিখুন" : "Please enter counted cash in drawer");
        return;
      }
      setIsShiftOpen(false);
      toast.success(isBn ? "শিফট সম্পন্ন ও ক্যাশ মেলানো হয়েছে" : "Shift closed and cash drawer reconciled");
    } else {
      setIsShiftOpen(true);
      setShiftStart(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      toast.success(isBn ? "নতুন শিফট চালু করা হয়েছে" : "New register shift opened");
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 flex items-center justify-center text-navy-950 shadow-lg shadow-gold-500/20">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {isBn ? "অর্ডার রেজিস্টার ও ক্যাশ ড্রয়ার শিফট" : "Orders Register & Cash Float Shifts"}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {isBn
                ? "লাইভ অর্ডার পর্যবেক্ষণ, ক্যাশিয়ার শিফট খোলা/বন্ধ এবং রসিদ রিপ্রিন্ট"
                : "Real-time order audit trail, cash reconciliation & thermal/A4 receipt reprint"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => {
              const rows: Array<Array<string | number>> = [
                ["NEXORA POS - SALES & ORDERS REGISTER", new Date().toLocaleDateString()],
                [],
                ["Order Number", "Date/Time", "Type", "Table", "Cashier", "Status", "Items", "Subtotal", "Discount", "VAT", "Total (BDT)", "Paid (BDT)", "Method"],
                ...filteredOrders.map((o) => [
                  o.orderNumber,
                  o.createdAt,
                  o.type,
                  o.tableNumber || "-",
                  o.cashierName || "Cashier",
                  o.status,
                  o.items.map((i) => `${i.quantity}x ${i.product.name}`).join("; "),
                  o.subtotal,
                  o.discountAmount,
                  o.taxAmount,
                  o.total,
                  o.paidAmount,
                  o.payments?.map((p) => p.method).join("+") || "CASH",
                ]),
              ];
              downloadCsvFile(`nexora-sales-orders-${new Date().toISOString().split("T")[0]}.csv`, rows);
              toast.success(isBn ? "সেলস রিপোর্ট ডাউনলোড হয়েছে!" : "Sales register CSV downloaded!");
            }}
            className="px-3.5 py-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/40 text-blue-300 font-bold text-xs flex items-center gap-1.5 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isBn ? "সেলস ডাউনলোড" : "Download Sales"}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 border border-navy-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-all"
          >
            <Printer className="w-3.5 h-3.5 text-gold-400" />
            <span>{isBn ? "প্রিন্ট" : "Print"}</span>
          </button>

          <span className="text-xs px-3 py-1.5 rounded-xl bg-navy-950/80 text-gold-400 border border-navy-800 font-mono font-bold">
            {filteredOrders.length} Orders Listed
          </span>
        </div>
      </div>

      {/* Cash Register Shift Float Cockpit */}
      <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl p-6 border border-navy-700/80 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div
              className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center font-bold",
                isShiftOpen
                  ? "bg-emerald-500/20 border border-emerald-500/30 text-emerald-400"
                  : "bg-red-500/20 border border-red-500/30 text-red-400"
              )}
            >
              <DollarSign className="w-6 h-6" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">
                  {isBn ? "ক্যাশিয়ার রেজিস্টার শিফট #১৪" : "Cashier Register Shift #14"}
                </h2>
                <span
                  className={cn(
                    "text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border",
                    isShiftOpen
                      ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                      : "bg-red-500/20 text-red-400 border-red-500/30"
                  )}
                >
                  {isShiftOpen ? "ACTIVE & OPEN" : "SHIFT CLOSED"}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isShiftOpen
                  ? `Opened at ${shiftStart} by Arif Rahman • Opening Float: ৳${openingBalance}`
                  : "Register closed. Open shift to resume cash transactions."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isShiftOpen ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-semibold">{isBn ? "গণনাকৃত ক্যাশ:" : "Counted Cash:"}</span>
                  <input
                    type="number"
                    placeholder="৳0.00"
                    value={closingBalance}
                    onChange={(e) => setClosingBalance(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono font-bold text-sm w-36 focus:outline-none focus:border-gold-500"
                  />
                </div>
                <button
                  onClick={handleToggleShift}
                  className="px-4 py-2.5 rounded-xl bg-red-600/90 hover:bg-red-500 text-white font-bold text-xs transition-all shadow-lg shadow-red-600/20"
                >
                  {isBn ? "শিফট বন্ধ ও মেলান" : "Close Shift & Reconcile"}
                </button>
              </>
            ) : (
              <button
                onClick={handleToggleShift}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-lg shadow-emerald-600/20"
              >
                {isBn ? "নতুন শিফট খুলুন" : "Open New Register Shift"}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden">
        <div className="p-5 border-b border-navy-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-navy-950/80 rounded-xl border border-navy-800">
            {["ALL", "COMPLETED", "PREPARING", "CONFIRMED", "VOIDED"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                  statusFilter === st
                    ? "bg-gold-500 text-navy-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                )}
              >
                {st === "ALL" ? (isBn ? "সব অর্ডার" : "All Orders") : st}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder={isBn ? "অর্ডার # বা টেবিল দিয়ে খুঁজুন..." : "Search by order #, table or cashier..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-navy-700 bg-navy-950/70 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-gold-500"
            />
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-navy-950/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-navy-800">
                <th className="py-3.5 px-4">{isBn ? "অর্ডার নম্বর" : "Order Number"}</th>
                <th className="py-3.5 px-4">{isBn ? "ধরন ও টেবিল" : "Type & Table"}</th>
                <th className="py-3.5 px-4">{isBn ? "ক্যাশিয়ার" : "Cashier"}</th>
                <th className="py-3.5 px-4">{isBn ? "স্ট্যাটাস" : "Status"}</th>
                <th className="py-3.5 px-4">{isBn ? "পেমেন্ট পদ্ধতি" : "Payment"}</th>
                <th className="py-3.5 px-4 text-right">{isBn ? "মোট বিল" : "Total Due"}</th>
                <th className="py-3.5 px-4 text-center">{isBn ? "অ্যাকশন" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800/60">
              {filteredOrders.map((order) => {
                const method = order.payments[0]?.method || "CASH";
                return (
                  <tr key={order.id} className="hover:bg-navy-800/30 transition-colors group">
                    <td className="py-3.5 px-4">
                      <span className="font-mono font-bold text-gold-400 group-hover:text-gold-300">
                        {order.orderNumber}
                      </span>
                      <p className="text-xs text-slate-400 mt-0.5">{order.createdAt}</p>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <UtensilsCrossed className="w-3.5 h-3.5 text-slate-500" />
                        <span className="font-semibold text-white">{order.tableNumber || "Direct"}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">{order.type}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="text-xs text-slate-300 font-medium">{order.cashierName || "Staff"}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={cn(
                          "text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border",
                          order.status === "COMPLETED"
                            ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                            : order.status === "PREPARING"
                            ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                            : "bg-blue-500/20 text-blue-400 border-blue-500/30"
                        )}
                      >
                        {order.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="text-xs font-bold font-mono px-2 py-0.5 rounded bg-navy-800 text-slate-200 border border-navy-700">
                        {method}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-extrabold text-white text-base">
                      {formatMoney(order.total)}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="px-2.5 py-1 rounded-lg bg-navy-800 hover:bg-navy-700 text-slate-300 text-xs font-semibold border border-navy-700 transition-colors flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isBn ? "বিবরণ" : "View"}</span>
                        </button>
                        <button
                          onClick={() => openReceiptForOrder(order)}
                          className="px-2.5 py-1 rounded-lg bg-gold-500/10 hover:bg-gold-500 text-gold-400 hover:text-navy-950 text-xs font-bold border border-gold-500/30 transition-all flex items-center gap-1"
                          title="Reprint thermal/A4 receipt"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{isBn ? "রসিদ" : "Print"}</span>
                        </button>
                        {order.status !== "VOIDED" && (
                          <button
                            onClick={() => handleVoidOrder(order.id, order.orderNumber)}
                            className="p-1.5 rounded-lg bg-navy-800 hover:bg-amber-500/20 text-slate-400 hover:text-amber-400 border border-navy-700 transition-colors"
                            title={isBn ? "অর্ডার বাতিল (Void)" : "Void Order"}
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteOrder(order.id, order.orderNumber)}
                          className="p-1.5 rounded-lg bg-navy-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-navy-700 transition-colors"
                          title={isBn ? "অর্ডার ডিলিট করুন" : "Delete Order"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span className="font-mono text-gold-400">{selectedOrder.orderNumber}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedOrder.type} • {selectedOrder.tableNumber} • {selectedOrder.createdAt}
                </p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Line Items */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ordered Items:</span>
              <div className="divide-y divide-navy-800/80">
                {selectedOrder.items.map((i) => (
                  <div key={i.id} className="py-2 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-white">{i.product.name}</p>
                      <p className="text-slate-400 font-mono">
                        {formatMoney(i.unitPrice)} × {i.quantity}
                      </p>
                    </div>
                    <span className="font-mono font-extrabold text-white text-sm">{formatMoney(i.total)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Summary */}
            <div className="p-4 rounded-xl bg-navy-950/80 border border-navy-800 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal:</span>
                <span className="font-mono text-white">{formatMoney(selectedOrder.subtotal)}</span>
              </div>
              {Number(selectedOrder.discountAmount) > 0 && (
                <div className="flex justify-between text-emerald-400 font-semibold">
                  <span>Discount:</span>
                  <span className="font-mono">-{formatMoney(selectedOrder.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-400">
                <span>VAT / Tax (5%):</span>
                <span className="font-mono text-white">{formatMoney(selectedOrder.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-gold-400 pt-2 border-t border-navy-800">
                <span>Total Amount:</span>
                <span className="font-mono">{formatMoney(selectedOrder.total)}</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-between items-center pt-2">
              <button
                onClick={() => {
                  toast.success(`Order ${selectedOrder.orderNumber} refund processed`);
                  setSelectedOrder(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 text-xs font-bold transition-colors"
              >
                Void / Refund Order
              </button>

              <button
                onClick={() => {
                  openReceiptForOrder(selectedOrder);
                  setSelectedOrder(null);
                }}
                className="px-5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-gold-500/20"
              >
                <Printer className="w-4 h-4" />
                <span>Print Thermal Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thermal / A4 Receipt Modal */}
      {activeReceipt && (
        <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}
    </div>
  );
}

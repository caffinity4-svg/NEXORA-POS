"use client";

import { useState, useEffect } from "react";
import {
  Users,
  Award,
  Search,
  UserPlus,
  Crown,
  TrendingUp,
  Gift,
  Phone,
  Mail,
  Calendar,
  DollarSign,
  Filter,
  Plus,
  Minus,
  Sparkles,
  CheckCircle2,
  X,
  ChevronRight,
  ShoppingBag,
  Edit2,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { formatMoney } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { STORAGE_KEYS, loadCollection, saveCollection } from "@/lib/local-store";

interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  loyaltyPoints: number;
  totalSpent: string;
  visitCount: number;
  tier: "PLATINUM" | "GOLD" | "SILVER" | "BRONZE";
  lastVisit: string;
  birthday?: string;
  notes?: string;
}

const INITIAL_CUSTOMERS: CustomerRecord[] = [
  {
    id: "c-101",
    name: "Arif Rahman",
    phone: "+880 1711-000001",
    email: "arif.rahman@nexorapos.com",
    loyaltyPoints: 1450,
    totalSpent: "48250.00",
    visitCount: 38,
    tier: "PLATINUM",
    lastVisit: "Today, 11:20 AM",
    birthday: "1990-05-14",
    notes: "Prefers corner booths. Frequent flat white drinker.",
  },
  {
    id: "c-102",
    name: "Dr. Nusrat Jahan",
    phone: "+880 1811-000002",
    email: "nusrat.j@healthorg.bd",
    loyaltyPoints: 680,
    totalSpent: "24600.00",
    visitCount: 19,
    tier: "GOLD",
    lastVisit: "Yesterday, 4:15 PM",
    birthday: "1994-11-20",
    notes: "Lactose-free milk preference.",
  },
  {
    id: "c-103",
    name: "Tanvir Ahmed",
    phone: "+880 1911-000003",
    email: "tanvir.dev@softbd.io",
    loyaltyPoints: 340,
    totalSpent: "14200.00",
    visitCount: 12,
    tier: "SILVER",
    lastVisit: "3 days ago",
  },
  {
    id: "c-104",
    name: "Farhana Chowdhury",
    phone: "+880 1611-000004",
    email: "farhana.c@designlab.net",
    loyaltyPoints: 120,
    totalSpent: "5800.00",
    visitCount: 5,
    tier: "BRONZE",
    lastVisit: "1 week ago",
  },
  {
    id: "c-105",
    name: "Kamrul Hasan",
    phone: "+880 1511-000005",
    loyaltyPoints: 890,
    totalSpent: "31500.00",
    visitCount: 26,
    tier: "GOLD",
    lastVisit: "4 days ago",
  },
];

export default function CustomersPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);

  useEffect(() => {
    setCustomers(loadCollection<CustomerRecord>(STORAGE_KEYS.CUSTOMERS, INITIAL_CUSTOMERS));
  }, []);

  const saveCustomers = (updated: CustomerRecord[]) => {
    setCustomers(updated);
    saveCollection(STORAGE_KEYS.CUSTOMERS, updated);
  };
  const [search, setSearch] = useState("");
  const [selectedTier, setSelectedTier] = useState<string>("ALL");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [pointsModalCustomer, setPointsModalCustomer] = useState<CustomerRecord | null>(null);
  const [pointsDelta, setPointsDelta] = useState(50);
  const [profileModalCustomer, setProfileModalCustomer] = useState<CustomerRecord | null>(null);

  // New Customer Form State
  const [newCust, setNewCust] = useState({
    name: "",
    phone: "",
    email: "",
    birthday: "",
    notes: "",
  });

  const filtered = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) ||
      (c.email && c.email.toLowerCase().includes(search.toLowerCase()));
    const matchesTier = selectedTier === "ALL" || c.tier === selectedTier;
    return matchesSearch && matchesTier;
  });

  // KPI Calculations
  const totalCustomers = customers.length;
  const totalLoyaltyPoints = customers.reduce((sum, c) => sum + c.loyaltyPoints, 0);
  const totalRevenueLtv = customers.reduce((sum, c) => sum + parseFloat(c.totalSpent), 0);
  const avgLtv = totalCustomers > 0 ? totalRevenueLtv / totalCustomers : 0;
  const vipCount = customers.filter((c) => c.tier === "PLATINUM" || c.tier === "GOLD").length;

  const openEditCustomer = (c: CustomerRecord) => {
    setEditingCustomer(c);
    setNewCust({
      name: c.name,
      phone: c.phone,
      email: c.email || "",
      birthday: c.birthday || "",
      notes: c.notes || "",
    });
    setIsAddModalOpen(true);
  };

  const handleDeleteCustomer = (id: string, name: string) => {
    saveCustomers(customers.filter((c) => c.id !== id));
    toast.success(isBn ? `${name} মুছে ফেলা হয়েছে` : `Deleted customer ${name}`);
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCust.name.trim() || !newCust.phone.trim()) {
      toast.error(isBn ? "নাম ও ফোন নম্বর দিন" : "Name and phone are required");
      return;
    }

    if (editingCustomer) {
      saveCustomers(
        customers.map((c) =>
          c.id === editingCustomer.id
            ? {
                ...c,
                name: newCust.name.trim(),
                phone: newCust.phone.trim(),
                email: newCust.email.trim() || undefined,
                birthday: newCust.birthday || undefined,
                notes: newCust.notes.trim() || undefined,
              }
            : c
        )
      );
      setEditingCustomer(null);
      setNewCust({ name: "", phone: "", email: "", birthday: "", notes: "" });
      setIsAddModalOpen(false);
      toast.success(isBn ? "গ্রাহকের তথ্য আপডেট হয়েছে" : "Customer updated successfully");
      return;
    }

    const created: CustomerRecord = {
      id: `c-${Date.now().toString().slice(-4)}`,
      name: newCust.name.trim(),
      phone: newCust.phone.trim(),
      email: newCust.email.trim() || undefined,
      birthday: newCust.birthday || undefined,
      notes: newCust.notes.trim() || undefined,
      loyaltyPoints: 50, // Welcome bonus
      totalSpent: "0.00",
      visitCount: 1,
      tier: "BRONZE",
      lastVisit: "Just now",
    };

    saveCustomers([created, ...customers]);
    setNewCust({ name: "", phone: "", email: "", birthday: "", notes: "" });
    setIsAddModalOpen(false);
    toast.success(isBn ? "গ্রাহক সফলভাবে যুক্ত হয়েছে (+৫০ ওয়েলকাম পয়েন্ট)" : "Customer registered (+50 welcome points)");
  };

  const handleAdjustPoints = (type: "ADD" | "DEDUCT") => {
    if (!pointsModalCustomer) return;
    const delta = type === "ADD" ? pointsDelta : -pointsDelta;
    const newTotal = Math.max(0, pointsModalCustomer.loyaltyPoints + delta);

    saveCustomers(
      customers.map((c) => (c.id === pointsModalCustomer.id ? { ...c, loyaltyPoints: newTotal } : c))
    );
    toast.success(
      isBn
        ? `${pointsModalCustomer.name} এর পয়েন্ট পরিবর্তিত হয়েছে (${newTotal} পয়েন্ট)`
        : `Updated points for ${pointsModalCustomer.name} (${newTotal} pts)`
    );
    setPointsModalCustomer(null);
  };

  const getTierBadge = (tier: CustomerRecord["tier"]) => {
    switch (tier) {
      case "PLATINUM":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gradient-to-r from-purple-900/60 to-purple-600/60 text-purple-200 border border-purple-500/40 shadow-sm">
            <Crown className="w-3 h-3 text-purple-300" />
            PLATINUM VIP
          </span>
        );
      case "GOLD":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-gold-400 border border-gold-500/40 shadow-sm">
            <Crown className="w-3 h-3 text-gold-400" />
            GOLD VIP
          </span>
        );
      case "SILVER":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            SILVER
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-950/40 text-amber-500 border border-amber-900/40">
            BRONZE
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header & Main Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-navy-900/60 backdrop-blur-md p-6 rounded-2xl border border-navy-700/80 shadow-xl">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gold-500/10 border border-gold-500/20 text-gold-400">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                {isBn ? "গ্রাহক ও লয়ালটি রিওয়ার্ডস" : "Customers & Loyalty CRM"}
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-gold-500/20 text-gold-400 border border-gold-500/30">
                  {totalCustomers} {isBn ? "জন গ্রাহক" : "Profiles"}
                </span>
              </h1>
              <p className="text-sm text-slate-400 mt-0.5">
                {isBn
                  ? "গ্রাহক প্রোফাইল, ভিজিট হিস্ট্রি, পার্সোনালাইজড অফার ও লয়ালটি রিওয়ার্ড পরিচালনা"
                  : "Track customer lifetime value, automated loyalty tiers, visit frequency & purchase behavior"}
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-bold text-sm shadow-lg shadow-gold-500/20 transition-all transform active:scale-95"
        >
          <UserPlus className="w-4 h-4" />
          {isBn ? "+ নতুন গ্রাহক যুক্ত করুন" : "+ Register Customer"}
        </button>
      </div>

      {/* Executive KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="bg-navy-800/80 backdrop-blur-sm rounded-2xl p-5 border border-navy-700 shadow-md flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {isBn ? "মোট কাস্টমার" : "Total Directory"}
            </p>
            <p className="text-2xl font-extrabold text-white mt-1">{totalCustomers}</p>
            <div className="flex items-center gap-1.5 mt-2 text-xs text-emerald-400 font-semibold">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>+14% {isBn ? "এই মাসে" : "this month"}</span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-navy-800/80 backdrop-blur-sm rounded-2xl p-5 border border-navy-700 shadow-md flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {isBn ? "ভিআইপি গ্রাহক" : "VIP Tier Members"}
            </p>
            <p className="text-2xl font-extrabold text-gold-400 mt-1">{vipCount}</p>
            <p className="text-xs text-slate-400 mt-2 font-medium">
              {isBn ? "গোল্ড ও প্ল্যাটিনাম সদস্য" : "Gold & Platinum Status"}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400">
            <Crown className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-navy-800/80 backdrop-blur-sm rounded-2xl p-5 border border-navy-700 shadow-md flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {isBn ? "মোট লয়ালটি পয়েন্ট" : "Points Outstanding"}
            </p>
            <p className="text-2xl font-extrabold text-white mt-1">
              {totalLoyaltyPoints.toLocaleString()} <span className="text-sm font-normal text-slate-400">pts</span>
            </p>
            <p className="text-xs text-slate-400 mt-2 font-medium">
              ≈ {formatMoney((totalLoyaltyPoints * 0.5).toFixed(2))} {isBn ? "মূল্যের রিওয়ার্ড" : "redeem value"}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <Award className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4 */}
        <div className="bg-navy-800/80 backdrop-blur-sm rounded-2xl p-5 border border-navy-700 shadow-md flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {isBn ? "গড় এলটিভি (LTV)" : "Average Lifetime Value"}
            </p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">
              {formatMoney(avgLtv.toFixed(0))}
            </p>
            <p className="text-xs text-slate-400 mt-2 font-medium">
              {isBn ? "প্রতি গ্রাহক আয়" : "Revenue per customer"}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Directory & Filtering Section */}
      <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden">
        {/* Filter Bar */}
        <div className="p-5 border-b border-navy-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Tier Switcher Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-navy-950/70 rounded-xl border border-navy-800">
            {["ALL", "PLATINUM", "GOLD", "SILVER", "BRONZE"].map((tier) => (
              <button
                key={tier}
                onClick={() => setSelectedTier(tier)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  selectedTier === tier
                    ? "bg-gold-500 text-navy-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {tier === "ALL" ? (isBn ? "সব গ্রাহক" : "All") : tier}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder={isBn ? "নাম, ফোন অথবা ইমেইল দিয়ে খুঁজুন..." : "Search by name, phone or email..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-navy-700 bg-navy-950/60 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500 transition-all"
            />
          </div>
        </div>

        {/* Customer Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-navy-950/40 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-navy-800">
                <th className="py-3.5 px-5">{isBn ? "গ্রাহক প্রোফাইল" : "Customer"}</th>
                <th className="py-3.5 px-4">{isBn ? "টিয়ার লেভেল" : "Tier"}</th>
                <th className="py-3.5 px-4">{isBn ? "যোগাযোগ" : "Contact"}</th>
                <th className="py-3.5 px-4 text-right">{isBn ? "ভিজিট" : "Visits"}</th>
                <th className="py-3.5 px-4 text-right">{isBn ? "লয়ালটি পয়েন্ট" : "Loyalty Points"}</th>
                <th className="py-3.5 px-4 text-right">{isBn ? "মোট খরচ" : "Total Spent"}</th>
                <th className="py-3.5 px-5 text-center">{isBn ? "অ্যাকশন" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800/60">
              {filtered.map((c) => {
                const initials = c.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2);

                return (
                  <tr
                    key={c.id}
                    className="hover:bg-navy-800/40 transition-colors group"
                  >
                    {/* Customer Name & Avatar */}
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-500/20 to-purple-500/20 border border-gold-500/30 flex items-center justify-center font-bold text-gold-400 text-sm shadow-sm">
                          {initials}
                        </div>
                        <div>
                          <p className="font-semibold text-white group-hover:text-gold-400 transition-colors flex items-center gap-1.5">
                            {c.name}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {isBn ? "শেষ ভিজিট:" : "Last seen:"} {c.lastVisit}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Tier */}
                    <td className="py-3.5 px-4">{getTierBadge(c.tier)}</td>

                    {/* Contact */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs text-slate-300 font-mono">
                          <Phone className="w-3.5 h-3.5 text-slate-500" />
                          <span>{c.phone}</span>
                        </div>
                        {c.email && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <Mail className="w-3.5 h-3.5 text-slate-500" />
                            <span className="truncate max-w-[160px]">{c.email}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Visits */}
                    <td className="py-3.5 px-4 text-right">
                      <span className="font-semibold text-white">{c.visitCount}</span>
                      <span className="text-xs text-slate-500 ml-1">orders</span>
                    </td>

                    {/* Loyalty Points */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gold-500/10 border border-gold-500/20 text-gold-400 font-bold text-xs">
                        <Award className="w-3.5 h-3.5" />
                        <span>{c.loyaltyPoints} pts</span>
                      </div>
                    </td>

                    {/* Total Spent */}
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                      {formatMoney(c.totalSpent)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setPointsModalCustomer(c)}
                          className="px-2.5 py-1 rounded-lg bg-navy-800 hover:bg-gold-500 hover:text-navy-950 text-gold-400 border border-navy-700 text-xs font-semibold transition-all"
                          title="Adjust loyalty points"
                        >
                          <Gift className="w-3.5 h-3.5 inline mr-1" />
                          {isBn ? "পয়েন্ট" : "Points"}
                        </button>
                        <button
                          onClick={() => setProfileModalCustomer(c)}
                          className="px-2.5 py-1 rounded-lg bg-navy-800 hover:bg-navy-700 text-slate-300 border border-navy-700 text-xs font-semibold transition-all"
                          title="View 360 profile"
                        >
                          {isBn ? "প্রোফাইল" : "Profile"}
                        </button>
                        <button
                          onClick={() => openEditCustomer(c)}
                          className="p-1.5 rounded-lg bg-navy-800 hover:bg-blue-500/20 text-slate-400 hover:text-blue-400 border border-navy-700 transition-all"
                          title={isBn ? "এডিট করুন" : "Edit Customer"}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteCustomer(c.id, c.name)}
                          className="p-1.5 rounded-lg bg-navy-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-navy-700 transition-all"
                          title={isBn ? "ডিলিট করুন" : "Delete Customer"}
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

      {/* Modal 1: Register Customer */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between p-5 border-b border-navy-800 bg-navy-950/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-gold-500/20 text-gold-400 border border-gold-500/30">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  {editingCustomer
                    ? isBn
                      ? "গ্রাহকের তথ্য এডিট করুন"
                      : "Edit Customer"
                    : isBn
                    ? "নতুন গ্রাহক নিবন্ধন করুন"
                    : "Register New Customer"}
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingCustomer(null);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "গ্রাহকের নাম *" : "Customer Name *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mahfuz Anam"
                  value={newCust.name}
                  onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950/70 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-gold-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "ফোন নম্বর *" : "Mobile Phone *"}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+880 1711..."
                    value={newCust.phone}
                    onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950/70 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    {isBn ? "ইমেইল (ঐচ্ছিক)" : "Email Address"}
                  </label>
                  <input
                    type="email"
                    placeholder="customer@domain.com"
                    value={newCust.email}
                    onChange={(e) => setNewCust({ ...newCust, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950/70 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "জন্মদিন (বার্থডে স্পেশাল অফার)" : "Date of Birth (Birthday Rewards)"}
                </label>
                <input
                  type="date"
                  value={newCust.birthday}
                  onChange={(e) => setNewCust({ ...newCust, birthday: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950/70 text-white text-sm focus:outline-none focus:border-gold-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "বিশেষ নোট / প্রেফারেন্স" : "Preferences / VIP Notes"}
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. VIP table preference, dietary restrictions..."
                  value={newCust.notes}
                  onChange={(e) => setNewCust({ ...newCust, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-navy-700 bg-navy-950/70 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-gold-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingCustomer(null);
                  }}
                  className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white text-sm font-medium"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-sm font-bold shadow-lg shadow-gold-500/20"
                >
                  {editingCustomer
                    ? isBn
                      ? "আপডেট করুন"
                      : "Save Changes"
                    : isBn
                    ? "সংরক্ষণ করুন"
                    : "Complete Registration"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Points Adjustment */}
      {pointsModalCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-navy-800 bg-navy-950/60 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Gift className="w-4 h-4 text-gold-400" />
                  {isBn ? "লয়ালটি পয়েন্ট সমন্বয়" : "Adjust Loyalty Points"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{pointsModalCustomer.name}</p>
              </div>
              <button
                onClick={() => setPointsModalCustomer(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="bg-navy-950/80 p-4 rounded-xl border border-navy-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">{isBn ? "বর্তমান ব্যালেন্স:" : "Current Balance:"}</span>
                <span className="text-xl font-bold text-gold-400">
                  {pointsModalCustomer.loyaltyPoints} pts
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                  {isBn ? "পয়েন্টের পরিমাণ" : "Points Amount"}
                </label>
                <div className="flex items-center gap-2">
                  {[25, 50, 100, 250].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPointsDelta(val)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                        pointsDelta === val
                          ? "bg-gold-500 text-navy-950 border-gold-400"
                          : "bg-navy-800 text-slate-300 border-navy-700 hover:border-gold-500/40"
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleAdjustPoints("DEDUCT")}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 text-sm font-semibold transition-all"
                >
                  <Minus className="w-4 h-4" />
                  {isBn ? "পয়েন্ট রিডিম" : "Redeem"}
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustPoints("ADD")}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-sm font-semibold transition-all"
                >
                  <Plus className="w-4 h-4" />
                  {isBn ? "পয়েন্ট যোগ" : "Add Points"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: 360 Customer Profile Drawer/Modal */}
      {profileModalCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-navy-800 bg-gradient-to-r from-navy-950 to-navy-900 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gold-500 to-purple-600 flex items-center justify-center text-white font-extrabold text-lg shadow-lg">
                  {profileModalCustomer.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    {profileModalCustomer.name}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    {getTierBadge(profileModalCustomer.tier)}
                    <span className="text-xs text-slate-400 font-mono">
                      {profileModalCustomer.phone}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setProfileModalCustomer(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Profile Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-navy-950/70 p-3.5 rounded-xl border border-navy-800 text-center">
                  <p className="text-[11px] text-slate-400 uppercase font-semibold">
                    {isBn ? "মোট ভিজিট" : "Total Visits"}
                  </p>
                  <p className="text-xl font-extrabold text-white mt-1">
                    {profileModalCustomer.visitCount}
                  </p>
                </div>
                <div className="bg-navy-950/70 p-3.5 rounded-xl border border-navy-800 text-center">
                  <p className="text-[11px] text-slate-400 uppercase font-semibold">
                    {isBn ? "মোট খরচ" : "Total Spent"}
                  </p>
                  <p className="text-xl font-extrabold text-emerald-400 mt-1">
                    {formatMoney(profileModalCustomer.totalSpent)}
                  </p>
                </div>
                <div className="bg-navy-950/70 p-3.5 rounded-xl border border-navy-800 text-center">
                  <p className="text-[11px] text-slate-400 uppercase font-semibold">
                    {isBn ? "লয়ালটি পয়েন্ট" : "Reward Points"}
                  </p>
                  <p className="text-xl font-extrabold text-gold-400 mt-1">
                    {profileModalCustomer.loyaltyPoints}
                  </p>
                </div>
              </div>

              {/* Preferences & Details */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  {isBn ? "প্রোফাইল বিবরণ" : "Account Insights"}
                </h4>
                <div className="bg-navy-950/50 p-4 rounded-xl border border-navy-800/80 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-400">{isBn ? "ইমেইল:" : "Email Address:"}</span>
                    <span className="text-white font-medium">
                      {profileModalCustomer.email || (isBn ? "দেওয়া হয়নি" : "Not provided")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{isBn ? "জন্মদিন:" : "Birthday:"}</span>
                    <span className="text-white font-medium">
                      {profileModalCustomer.birthday || (isBn ? "দেওয়া হয়নি" : "Not specified")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{isBn ? "নোট / প্রেফারেন্স:" : "Preferences:"}</span>
                    <span className="text-gold-300 font-medium">
                      {profileModalCustomer.notes || (isBn ? "সাধারণ গ্রাহক" : "Regular customer")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setProfileModalCustomer(null)}
                  className="px-5 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
                >
                  {isBn ? "বন্ধ করুন" : "Close"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import {
  UserCheck,
  Clock,
  Banknote,
  Users,
  Plus,
  Search,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  X,
  Phone,
  Mail,
  Award,
  Edit2,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { formatMoney, cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { STORAGE_KEYS, loadCollection, saveCollection } from "@/lib/local-store";

interface EmployeeRow {
  id: string;
  employeeNumber: string;
  name: string;
  phone: string;
  position: string;
  department: string;
  salary: string;
  clockedIn: boolean;
  clockInTime?: string;
  shiftHours?: number;
}

const INITIAL_EMPLOYEES: EmployeeRow[] = [
  {
    id: "e-1",
    employeeNumber: "EMP-001",
    name: "Arif Rahman",
    phone: "+880 1711-000001",
    position: "General Store Manager",
    department: "Management",
    salary: "45000",
    clockedIn: true,
    clockInTime: "08:45 AM",
    shiftHours: 8.5,
  },
  {
    id: "e-2",
    employeeNumber: "EMP-002",
    name: "Tanvir Ahmed",
    phone: "+880 1911-000003",
    position: "Head Barista",
    department: "Beverage & Barista",
    salary: "30000",
    clockedIn: true,
    clockInTime: "09:00 AM",
    shiftHours: 8.0,
  },
  {
    id: "e-3",
    employeeNumber: "EMP-003",
    name: "Sadia Islam",
    phone: "+880 1812-445566",
    position: "Senior POS Cashier",
    department: "Front Desk & POS",
    salary: "22000",
    clockedIn: true,
    clockInTime: "09:15 AM",
    shiftHours: 7.8,
  },
  {
    id: "e-4",
    employeeNumber: "EMP-004",
    name: "Chef Kamrul Hasan",
    phone: "+880 1511-000005",
    position: "Executive Kitchen Chef",
    department: "Kitchen & Grills",
    salary: "40000",
    clockedIn: false,
    shiftHours: 8.0,
  },
  {
    id: "e-5",
    employeeNumber: "EMP-005",
    name: "Fatima Noor",
    phone: "+880 1612-889900",
    position: "Pastry & Bakery Chef",
    department: "Kitchen & Grills",
    salary: "28000",
    clockedIn: true,
    clockInTime: "08:30 AM",
    shiftHours: 8.5,
  },
  {
    id: "e-6",
    employeeNumber: "EMP-006",
    name: "Mehedi Hasan",
    phone: "+880 1719-223344",
    position: "Table Expeditor / Server",
    department: "Service Staff",
    salary: "18000",
    clockedIn: true,
    clockInTime: "10:00 AM",
    shiftHours: 6.5,
  },
];

export default function EmployeesPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";

  const [employees, setEmployees] = useState<EmployeeRow[]>([]);

  useEffect(() => {
    setEmployees(loadCollection<EmployeeRow>(STORAGE_KEYS.EMPLOYEES, INITIAL_EMPLOYEES));
  }, []);

  const saveEmployees = (updated: EmployeeRow[]) => {
    setEmployees(updated);
    saveCollection(STORAGE_KEYS.EMPLOYEES, updated);
  };
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDept] = useState<string>("ALL");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeeRow | null>(null);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    position: "",
    department: "Front Desk & POS",
    salary: "",
  });

  const departments = [
    "ALL",
    "Management",
    "Beverage & Barista",
    "Front Desk & POS",
    "Kitchen & Grills",
    "Service Staff",
  ];

  const filtered = employees.filter((e) => {
    const matchDept = selectedDept === "ALL" || e.department === selectedDept;
    const q = search.toLowerCase();
    const matchSearch =
      e.name.toLowerCase().includes(q) ||
      e.position.toLowerCase().includes(q) ||
      e.employeeNumber.toLowerCase().includes(q) ||
      e.phone.includes(q);
    return matchDept && matchSearch;
  });

  const toggleClock = (id: string, name: string, current: boolean) => {
    saveEmployees(
      employees.map((emp) =>
        emp.id === id
          ? {
              ...emp,
              clockedIn: !current,
              clockInTime: !current
                ? new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                : undefined,
            }
          : emp
      )
    );
    toast.success(
      isBn
        ? `${name} ${current ? "শিফট ক্লক-আউট করেছেন" : "শিফট ক্লক-ইন করেছেন"}`
        : `${name} ${current ? "clocked out" : "clocked in for duty"}`
    );
  };

  const openEditEmp = (emp: EmployeeRow) => {
    setEditingEmp(emp);
    setForm({
      name: emp.name,
      phone: emp.phone,
      position: emp.position,
      department: emp.department,
      salary: emp.salary,
    });
    setIsAddOpen(true);
  };

  const handleDeleteEmp = (id: string, name: string) => {
    saveEmployees(employees.filter((emp) => emp.id !== id));
    toast.success(isBn ? `${name} কে তালিকা থেকে মুছে ফেলা হয়েছে` : `Removed ${name} from staff`);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.salary.trim()) return;

    if (editingEmp) {
      saveEmployees(
        employees.map((emp) =>
          emp.id === editingEmp.id
            ? {
                ...emp,
                name: form.name.trim(),
                phone: form.phone.trim() || emp.phone,
                position: form.position.trim() || emp.position,
                department: form.department,
                salary: form.salary.trim(),
              }
            : emp
        )
      );
      setEditingEmp(null);
      setForm({ name: "", phone: "", position: "", department: "Front Desk & POS", salary: "" });
      setIsAddOpen(false);
      toast.success(isBn ? "কর্মীর তথ্য আপডেট হয়েছে" : "Staff member updated");
      return;
    }

    const newEmp: EmployeeRow = {
      id: `e-${Date.now()}`,
      employeeNumber: `EMP-00${employees.length + 1}`,
      name: form.name.trim(),
      phone: form.phone.trim() || "+880 1711-000000",
      position: form.position.trim() || "Staff",
      department: form.department,
      salary: form.salary.trim(),
      clockedIn: false,
      shiftHours: 8,
    };

    saveEmployees([newEmp, ...employees]);
    setForm({ name: "", phone: "", position: "", department: "Front Desk & POS", salary: "" });
    setIsAddOpen(false);
    toast.success(isBn ? "নতুন কর্মী যুক্ত হয়েছে" : "Staff member registered");
  };

  // KPIs
  const totalStaff = employees.length;
  const onDutyCount = employees.filter((e) => e.clockedIn).length;
  const totalPayroll = employees.reduce((sum, e) => sum + parseFloat(e.salary), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 flex items-center justify-center text-navy-950 shadow-lg shadow-gold-500/20">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {isBn ? "কর্মী ব্যবস্থাপনা, উপস্থিতি ও বেতন" : "Staff Roster, Attendance & Payroll"}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {isBn
                ? "কর্মীদের শিফট ক্লক-ইন/আউট ট্র্যাকিং, বিভাগীয় দায়িত্ব এবং মাসিক পে-রোল"
                : "Live shift attendance, role-based access, hourly labor logs & monthly salaries"}
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsAddOpen(true)}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-extrabold text-xs shadow-lg shadow-gold-500/20 flex items-center gap-1.5 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>{isBn ? "+ নতুন কর্মী" : "+ Add Employee"}</span>
        </button>
      </div>

      {/* Staff KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-slate-400">
            {isBn ? "মোট কর্মী" : "Total Employees"}
          </span>
          <p className="text-2xl font-extrabold text-white mt-1">{totalStaff}</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-emerald-400">
            {isBn ? "এখন ডিউটিতে আছেন" : "On Duty Today"}
          </span>
          <p className="text-2xl font-extrabold text-emerald-400 mt-1">{onDutyCount} Active</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-gold-400">
            {isBn ? "মাসিক মোট বেতন" : "Monthly Payroll"}
          </span>
          <p className="text-2xl font-extrabold text-gold-400 mt-1">{formatMoney(totalPayroll.toString())}</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-purple-400">
            {isBn ? "শিফট কভারেজ" : "Shift Coverage"}
          </span>
          <p className="text-2xl font-extrabold text-purple-300 mt-1">100% Full</p>
        </div>
      </div>

      {/* Roster & Attendance Directory */}
      <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden">
        {/* Filter Bar */}
        <div className="p-5 border-b border-navy-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Department Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-navy-950/80 rounded-xl border border-navy-800 overflow-x-auto scrollbar-none">
            {departments.map((dept) => (
              <button
                key={dept}
                onClick={() => setSelectedDept(dept)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all",
                  selectedDept === dept
                    ? "bg-gold-500 text-navy-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                )}
              >
                {dept === "ALL" ? (isBn ? "সকল বিভাগ" : "All Departments") : dept}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder={isBn ? "নাম, পদবি বা ফোন দিয়ে খুঁজুন..." : "Search staff name, role or phone..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-navy-700 bg-navy-950/70 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-gold-500"
            />
          </div>
        </div>

        {/* Staff Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-navy-950/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-navy-800">
                <th className="py-3.5 px-4">{isBn ? "আইডি ও কর্মী" : "Staff Member"}</th>
                <th className="py-3.5 px-4">{isBn ? "বিভাগ ও পদবি" : "Role & Department"}</th>
                <th className="py-3.5 px-4">{isBn ? "যোগাযোগ" : "Contact"}</th>
                <th className="py-3.5 px-4 text-right">{isBn ? "মাসিক বেতন" : "Base Salary"}</th>
                <th className="py-3.5 px-4 text-center">{isBn ? "উপস্থিতি স্ট্যাটাস" : "Shift Attendance"}</th>
                <th className="py-3.5 px-4 text-center">{isBn ? "অ্যাকশন" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800/60">
              {filtered.map((emp) => (
                <tr key={emp.id} className="hover:bg-navy-800/30 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-navy-800 border border-navy-700 flex items-center justify-center font-bold text-gold-400 text-xs">
                        {emp.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-white">{emp.name}</p>
                        <span className="font-mono text-xs text-gold-400">{emp.employeeNumber}</span>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-200">{emp.position}</p>
                    <span className="text-xs text-slate-400">{emp.department}</span>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                    <div className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      <span>{emp.phone}</span>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono font-extrabold text-gold-400">
                    {formatMoney(emp.salary)}
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => toggleClock(emp.id, emp.name, emp.clockedIn)}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all active:scale-95",
                        emp.clockedIn
                          ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30"
                          : "bg-navy-800 text-slate-400 border-navy-700 hover:border-gold-500/40 hover:text-white"
                      )}
                      title="Click to Clock-In / Clock-Out"
                    >
                      <Clock className="w-3 h-3" />
                      <span>
                        {emp.clockedIn
                          ? `On Duty (${emp.clockInTime || "Active"})`
                          : "Clock In"}
                      </span>
                    </button>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditEmp(emp)}
                        className="p-1.5 rounded-lg bg-navy-800 hover:bg-blue-500/20 text-slate-400 hover:text-blue-400 border border-navy-700 transition-colors"
                        title={isBn ? "এডিট করুন" : "Edit Staff"}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEmp(emp.id, emp.name)}
                        className="p-1.5 rounded-lg bg-navy-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-navy-700 transition-colors"
                        title={isBn ? "ডিলিট করুন" : "Delete Staff"}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Staff Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-gold-400" />
                <span>
                  {editingEmp
                    ? isBn
                      ? "কর্মীর তথ্য এডিট করুন"
                      : "Edit Staff Member"
                    : isBn
                    ? "নতুন কর্মী নিবন্ধন করুন"
                    : "Register New Staff Member"}
                </span>
              </h3>
              <button
                onClick={() => {
                  setIsAddOpen(false);
                  setEditingEmp(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "সম্পূর্ণ নাম *" : "Full Name *"}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shakil Ahmed"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "ফোন নম্বর *" : "Phone (+880...)"}
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+880 1711..."
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "পদবি *" : "Role / Position *"}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Barista, Cashier, Chef"
                    value={form.position}
                    onChange={(e) => setForm({ ...form, position: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "বিভাগ" : "Department"}
                  </label>
                  <select
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                  >
                    <option value="Front Desk & POS">Front Desk & POS</option>
                    <option value="Beverage & Barista">Beverage & Barista</option>
                    <option value="Kitchen & Grills">Kitchen & Grills</option>
                    <option value="Management">Management</option>
                    <option value="Service Staff">Service Staff</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  {isBn ? "মাসিক মূল বেতন (৳) *" : "Monthly Base Salary (৳) *"}
                </label>
                <input
                  type="number"
                  required
                  placeholder="25000"
                  value={form.salary}
                  onChange={(e) => setForm({ ...form, salary: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono font-bold text-sm focus:outline-none focus:border-gold-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddOpen(false);
                    setEditingEmp(null);
                  }}
                  className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white text-sm"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-sm font-bold shadow-lg shadow-gold-500/20"
                >
                  {editingEmp
                    ? isBn
                      ? "আপডেট করুন"
                      : "Save Changes"
                    : isBn
                    ? "নিবন্ধন করুন"
                    : "Register Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

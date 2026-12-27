"use client";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  Users,
  Shield,
  UserPlus,
  KeyRound,
  CheckCircle2,
  Search,
  Copy,
  ArrowLeft,
  Lock,
  Edit2,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import {
  STORAGE_KEYS,
  isAppFactoryReset,
  loadCollection,
  saveCollection,
  exportStoreSnapshot,
  getBusinessProfile,
} from "@/lib/local-store";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

interface PermissionItem {
  id: string;
  resource: string;
  action: string;
  description?: string;
}

interface RoleItem {
  id: string;
  name: string;
  description?: string;
  isSystem: boolean;
  permissions: Array<{ permission: PermissionItem }>;
  _count?: { userRoles: number };
}

interface StaffUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  status: "ACTIVE" | "INVITED" | "SUSPENDED";
  roleName: string;
  branchName: string;
  lastLogin: string;
  password?: string;
  allowedModules?: Record<string, boolean>;
  tenantId?: string;
  tenantName?: string;
  createdByEmail?: string;
}

const DEFAULT_STAFF_MODULES: Record<string, boolean> = {
  pos: true,
  kds: true,
  tables: true,
  orders: true,
  products: true,
  inventory: true,
  customers: true,
  employees: false,
  accounting: false,
  reports: false,
  aiAdvisor: false,
  settings: false,
};

const DEMO_PERMISSIONS: PermissionItem[] = [
  { id: "p1", resource: "orders", action: "create", description: "Create POS Orders" },
  { id: "p2", resource: "orders", action: "read", description: "View Orders & Receipts" },
  { id: "p3", resource: "orders", action: "refund", description: "Issue Refunds & Void Bills" },
  { id: "p4", resource: "inventory", action: "read", description: "View Stock Levels" },
  { id: "p5", resource: "inventory", action: "adjust", description: "Perform Stock Adjustments & PO" },
  { id: "p6", resource: "accounting", action: "read", description: "View GL & Financial Statements" },
  { id: "p7", resource: "accounting", action: "write", description: "Post Manual Journal Vouchers" },
  { id: "p8", resource: "reports", action: "export", description: "Export Financial Reports to PDF/Excel" },
  { id: "p9", resource: "settings", action: "manage", description: "Configure Branches & Business Profile" },
  { id: "p10", resource: "kds", action: "bump", description: "Interact with Kitchen/Bar Display" },
];

const DEMO_ROLES: RoleItem[] = [
  {
    id: "r-owner",
    name: "Owner / Executive Admin",
    description: "Complete full system administrative access across all tenant branches",
    isSystem: true,
    permissions: DEMO_PERMISSIONS.map((p) => ({ permission: p })),
    _count: { userRoles: 2 },
  },
  {
    id: "r-manager",
    name: "Branch General Manager",
    description: "Operational management: staff supervision, inventory POs & POS voids",
    isSystem: true,
    permissions: DEMO_PERMISSIONS.slice(0, 8).map((p) => ({ permission: p })),
    _count: { userRoles: 4 },
  },
  {
    id: "r-cashier",
    name: "Senior Cashier",
    description: "Touch POS checkout, cash drawer reconciliation & receipt printing",
    isSystem: true,
    permissions: DEMO_PERMISSIONS.slice(0, 3).map((p) => ({ permission: p })),
    _count: { userRoles: 12 },
  },
  {
    id: "r-kitchen",
    name: "Kitchen Head Chef",
    description: "KDS ticket progression, station routing and ingredient prep",
    isSystem: false,
    permissions: [
      { permission: DEMO_PERMISSIONS[1] },
      { permission: DEMO_PERMISSIONS[9] },
    ],
    _count: { userRoles: 6 },
  },
  {
    id: "r-barista",
    name: "Barista Specialist",
    description: "BDS drink queue tracking and specialty brew sequencing",
    isSystem: false,
    permissions: [
      { permission: DEMO_PERMISSIONS[1] },
      { permission: DEMO_PERMISSIONS[9] },
    ],
    _count: { userRoles: 4 },
  },
];

const DEMO_USERS: StaffUser[] = [
  {
    id: "u-1",
    name: "Farhan Ahmed",
    email: "farhan@nexora.com",
    phone: "+880 1711-892011",
    status: "ACTIVE",
    roleName: "Owner / Executive Admin",
    branchName: "All Outlets",
    lastLogin: "Just now",
  },
  {
    id: "u-2",
    name: "Nusrat Jahan",
    email: "nusrat@nexora.com",
    phone: "+880 1712-443322",
    status: "ACTIVE",
    roleName: "Branch General Manager",
    branchName: "Banani Flagship Lounge",
    lastLogin: "14 mins ago",
  },
  {
    id: "u-3",
    name: "Tanvir Hasan",
    email: "tanvir.h@nexora.com",
    phone: "+880 1713-998877",
    status: "ACTIVE",
    roleName: "Senior Cashier",
    branchName: "Banani Flagship Lounge",
    lastLogin: "1 hour ago",
  },
  {
    id: "u-4",
    name: "Chef Shafiqul Islam",
    email: "shafiq@nexora.com",
    phone: "+880 1714-223344",
    status: "ACTIVE",
    roleName: "Kitchen Head Chef",
    branchName: "Banani Flagship Lounge",
    lastLogin: "2 hours ago",
  },
  {
    id: "u-5",
    name: "Sadia Rahman",
    email: "sadia.r@nexora.com",
    phone: "+880 1715-667788",
    status: "INVITED",
    roleName: "Barista Specialist",
    branchName: "Gulshan-2 Executive Club",
    lastLogin: "Pending Invite",
  },
];

export default function TeamAndRolesPage() {
  const queryClient = useQueryClient();

  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>(DEMO_ROLES);

  const syncTeamToServer = (nextUsers: StaffUser[], nextRoles: RoleItem[]) => {
    try {
      let enabledModules: Record<string, boolean> | null = null;
      const rawMods = localStorage.getItem("nexora_enabled_modules");
      if (rawMods) enabledModules = JSON.parse(rawMods);
      void fetch("/api/sync-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffUsers: nextUsers,
          roles: nextRoles,
          ...(enabledModules ? { enabledModules } : {}),
          storeData: exportStoreSnapshot(),
          replaceStaff: true,
        }),
      }).catch(() => {});
    } catch {}
  };

  useEffect(() => {
    const reset = isAppFactoryReset();
    const loadedUsers = loadCollection<StaffUser>(STORAGE_KEYS.TEAM_USERS, reset ? [] : DEMO_USERS);
    const loadedRoles = loadCollection<RoleItem>(STORAGE_KEYS.TEAM_ROLES, DEMO_ROLES);
    setUsers(loadedUsers);
    setRoles(loadedRoles);
    syncTeamToServer(loadedUsers, loadedRoles);
  }, []);

  const updateUsers = (updater: (prev: StaffUser[]) => StaffUser[]) => {
    setUsers((prev) => {
      const next = updater(prev);
      saveCollection(STORAGE_KEYS.TEAM_USERS, next);
      syncTeamToServer(next, roles);
      return next;
    });
  };

  const updateRoles = (updater: (prev: RoleItem[]) => RoleItem[]) => {
    setRoles((prev) => {
      const next = updater(prev);
      saveCollection(STORAGE_KEYS.TEAM_ROLES, next);
      syncTeamToServer(users, next);
      return next;
    });
  };
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRoleFilter, setSelectedRoleFilter] = useState("ALL");
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);

  const [staffForm, setStaffForm] = useState({
    name: "",
    email: "",
    password: "Password@123",
    phone: "",
    roleName: "Senior Cashier",
    branchName: "Banani Flagship Lounge",
    allowedModules: { ...DEFAULT_STAFF_MODULES },
  });

  const [roleForm, setRoleForm] = useState({
    name: "",
    description: "",
    permissionIds: ["p1", "p2"] as string[],
  });

  const { data: apiUsers } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const { data } = await api.get<{ success: boolean; data: any[] }>("/api/v1/users");
      return data.data;
    },
    retry: false,
  });

  const createStaffMutation = useMutation({
    mutationFn: async (payload: typeof staffForm) => {
      const { data } = await api.post("/api/v1/users", payload);
      return data;
    },
    onSuccess: () => {
      const newStaff: StaffUser = {
        id: `u-${Date.now()}`,
        name: staffForm.name,
        email: staffForm.email,
        phone: staffForm.phone || "+880 1710-000000",
        status: "ACTIVE",
        roleName: staffForm.roleName,
        branchName: staffForm.branchName,
        lastLogin: "Never",
        password: staffForm.password,
        allowedModules: { ...staffForm.allowedModules },
      };
      updateUsers((prev) => [newStaff, ...prev]);
      toast.success("Staff member invited successfully");
      setShowInviteModal(false);
      setStaffForm({
        name: "",
        email: "",
        password: "Password@123",
        phone: "",
        roleName: "Senior Cashier",
        branchName: "Banani Flagship Lounge",
        allowedModules: { ...DEFAULT_STAFF_MODULES },
      });
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: () => {
      // Local fallback in demo mode
      const newStaff: StaffUser = {
        id: `u-${Date.now()}`,
        name: staffForm.name,
        email: staffForm.email,
        phone: staffForm.phone || "+880 1710-000000",
        status: "ACTIVE",
        roleName: staffForm.roleName,
        branchName: staffForm.branchName,
        lastLogin: "Never",
        password: staffForm.password,
        allowedModules: { ...staffForm.allowedModules },
      };
      updateUsers((prev) => [newStaff, ...prev]);
      setShowInviteModal(false);
      setStaffForm({
        name: "",
        email: "",
        password: "Password@123",
        phone: "",
        roleName: "Senior Cashier",
        branchName: "Banani Flagship Lounge",
        allowedModules: { ...DEFAULT_STAFF_MODULES },
      });
      toast.success(`Staff member "${newStaff.name}" added to roster`);
    },
  });

  const openEditStaff = (u: StaffUser) => {
    setEditingStaff(u);
    setStaffForm({
      name: u.name,
      email: u.email,
      password: u.password || "Password@123",
      phone: u.phone || "",
      roleName: u.roleName,
      branchName: u.branchName,
      allowedModules: u.allowedModules ? { ...DEFAULT_STAFF_MODULES, ...u.allowedModules } : { ...DEFAULT_STAFF_MODULES },
    });
    setShowInviteModal(true);
  };

  const handleDeleteStaff = (u: StaffUser) => {
    updateUsers((prev) => prev.filter((x) => x.id !== u.id));
    toast.success(`Removed "${u.name}" from team roster`);
  };

  const handleDeleteRole = (r: RoleItem) => {
    if (r.isSystem) {
      toast.error("System roles cannot be deleted");
      return;
    }
    updateRoles((prev) => prev.filter((x) => x.id !== r.id));
    toast.success(`Deleted role "${r.name}"`);
  };

  const handleToggleStatus = (userId: string) => {
    updateUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const nextStatus = u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
          toast.success(`Status changed to ${nextStatus}`);
          return { ...u, status: nextStatus };
        }
        return u;
      })
    );
  };

  const togglePermission = (permId: string) => {
    setRoleForm((prev) => ({
      ...prev,
      permissionIds: prev.permissionIds.includes(permId)
        ? prev.permissionIds.filter((id) => id !== permId)
        : [...prev.permissionIds, permId],
    }));
  };

  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.name.trim()) return;
    if (roleForm.permissionIds.length === 0) {
      toast.error("Please select at least 1 permission");
      return;
    }

    const newRole: RoleItem = {
      id: `r-${Date.now()}`,
      name: roleForm.name,
      description: roleForm.description || "Custom role with specific access",
      isSystem: false,
      permissions: DEMO_PERMISSIONS.filter((p) => roleForm.permissionIds.includes(p.id)).map(
        (p) => ({ permission: p })
      ),
      _count: { userRoles: 0 },
    };

    updateRoles((prev) => [...prev, newRole]);
    setRoleForm({ name: "", description: "", permissionIds: ["p1", "p2"] });
    toast.success(`Role "${newRole.name}" created successfully`);
  };

  const filteredUsers = users.filter((u) => {
    const matchSearch =
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchRole = selectedRoleFilter === "ALL" || u.roleName === selectedRoleFilter;
    return matchSearch && matchRole;
  });

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm text-navy-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold-500 shadow-sm";

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/settings"
            className="p-2.5 rounded-xl bg-white dark:bg-navy-800 border border-gray-200 dark:border-navy-700 text-gray-600 dark:text-navy-300 hover:border-gold-500 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-navy-900 dark:text-white flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-gold-500/10 text-gold-500 border border-gold-500/20">
                <Users className="w-5 h-5" />
              </span>
              Team, RBAC Roles & Staff Access
            </h1>
            <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
              Multi-branch staff rosters, PIN credentials & granular permission matrices
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setEditingStaff(null);
            setStaffForm({
              name: "",
              email: "",
              password: "Password@123",
              phone: "",
              roleName: "Senior Cashier",
              branchName: "Banani Flagship Lounge",
              allowedModules: { ...DEFAULT_STAFF_MODULES },
            });
            setShowInviteModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow-md transition-all"
        >
          <UserPlus className="w-4 h-4" />
          Add / Invite Staff
        </button>
      </div>

      {/* Staff Roster Table Section */}
      <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-navy-900 dark:text-white">Active Team Members</h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-navy-100 dark:bg-navy-700 text-navy-800 dark:text-navy-200">
              {users.length} Total
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-gray-400" />
              <input
                type="text"
                placeholder="Search staff..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-gold-500 w-full sm:w-52"
              />
            </div>

            <select
              value={selectedRoleFilter}
              onChange={(e) => setSelectedRoleFilter(e.target.value)}
              className="py-1.5 px-2.5 rounded-lg border border-gray-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-gold-500"
            >
              <option value="ALL">All Roles</option>
              {roles.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-navy-700 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                <th className="py-3 px-3">Team Member</th>
                <th className="py-3 px-3">Role / Designation</th>
                <th className="py-3 px-3">Branch Location</th>
                <th className="py-3 px-3">Last Active</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-navy-700">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50/50 dark:hover:bg-navy-900/30">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gold-500/20 text-gold-600 dark:text-gold-400 font-extrabold text-xs flex items-center justify-center border border-gold-500/30">
                        {u.name
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")}
                      </div>
                      <div>
                        <p className="font-bold text-navy-900 dark:text-white text-xs">{u.name}</p>
                        <p className="text-[11px] text-gray-500 dark:text-navy-400">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-navy-50 dark:bg-navy-900 text-navy-800 dark:text-navy-200 border border-gray-200 dark:border-navy-700">
                      {u.roleName}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-gray-600 dark:text-navy-300">
                    {u.branchName}
                  </td>
                  <td className="py-3 px-3 text-xs text-gray-500 dark:text-navy-400">
                    {u.lastLogin}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase",
                        u.status === "ACTIVE" && "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20",
                        u.status === "INVITED" && "bg-blue-500/10 text-blue-600 border border-blue-500/20",
                        u.status === "SUSPENDED" && "bg-red-500/10 text-red-600 border border-red-500/20"
                      )}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const origin =
                            typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
                          let enabledModules: Record<string, boolean> | null = null;
                          try {
                            const rawMods = localStorage.getItem("nexora_enabled_modules");
                            if (rawMods) enabledModules = JSON.parse(rawMods);
                          } catch {}
                          const token = btoa(
                            unescape(
                              encodeURIComponent(
                                JSON.stringify({
                                  type: "staff",
                                  record: u,
                                  roles,
                                  enabledModules: u.allowedModules || enabledModules,
                                  storeData: exportStoreSnapshot(),
                                })
                              )
                            )
                          );
                          navigator.clipboard?.writeText(
                            `${origin}/login?provision=${encodeURIComponent(token)}`
                          );
                          toast.success("Direct Login & Device Sync Link copied!");
                        }}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-gold-500 hover:bg-gold-500/10 transition-all"
                        title="Copy Login Link"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditStaff(u)}
                        className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-500/10 transition-all"
                        title="Edit Staff"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteStaff(u)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 transition-all"
                        title="Delete Staff"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(u.id)}
                        className={cn(
                          "text-xs font-bold px-2.5 py-1 rounded-lg transition-all",
                          u.status === "ACTIVE"
                            ? "text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            : "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                        )}
                      >
                        {u.status === "ACTIVE" ? "Suspend" : "Activate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Roles & Permissions Matrix */}
      <section className="bg-white dark:bg-navy-800 rounded-2xl p-6 shadow-card border border-gray-100 dark:border-navy-700 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-navy-900 dark:text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-gold-500" />
            Security Roles & Granular Permissions
          </h2>
          <p className="text-xs text-gray-500 dark:text-navy-300 mt-0.5">
            Configure system roles, access thresholds, void authorizations and financial report visibility
          </p>
        </div>

        {/* Existing Roles Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((r) => (
            <div
              key={r.id}
              className="p-5 rounded-2xl border border-gray-200 dark:border-navy-700 bg-gray-50/50 dark:bg-navy-900/40 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-sm text-navy-900 dark:text-white">{r.name}</h3>
                  {r.isSystem ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gold-500/10 text-gold-600 border border-gold-500/30">
                      System
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDeleteRole(r)}
                      className="p-1 rounded-lg text-red-500 hover:bg-red-500/10 transition-all"
                      title="Delete Custom Role"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-navy-400 leading-relaxed">
                  {r.description}
                </p>
              </div>

              <div className="pt-3 border-t border-gray-200 dark:border-navy-700 flex items-center justify-between text-xs">
                <span className="font-bold text-gold-600">
                  {r.permissions.length} Permissions Active
                </span>
                <span className="text-gray-400">{r._count?.userRoles ?? 0} Staff assigned</span>
              </div>
            </div>
          ))}
        </div>

        {/* Create Custom Role Section */}
        <form
          onSubmit={handleCreateRole}
          className="p-5 rounded-2xl bg-gray-50 dark:bg-navy-900/60 border border-gray-200 dark:border-navy-700 space-y-4"
        >
          <h3 className="font-bold text-sm text-navy-900 dark:text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-gold-500" />
            Create Custom RBAC Role
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Role Name (e.g. Inventory Receiving Supervisor)"
              value={roleForm.name}
              onChange={(e) => setRoleForm((r) => ({ ...r, name: e.target.value }))}
              className={inputCls}
              required
            />
            <input
              type="text"
              placeholder="Role description & purpose"
              value={roleForm.description}
              onChange={(e) => setRoleForm((r) => ({ ...r, description: e.target.value }))}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-2">
              Select Role Permissions:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {DEMO_PERMISSIONS.map((perm) => {
                const isChecked = roleForm.permissionIds.includes(perm.id);
                return (
                  <label
                    key={perm.id}
                    className={cn(
                      "flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-all",
                      isChecked
                        ? "bg-gold-500/10 border-gold-500 text-navy-900 dark:text-white"
                        : "bg-white dark:bg-navy-900 border-gray-200 dark:border-navy-700 text-gray-600 dark:text-navy-300"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => togglePermission(perm.id)}
                      className="rounded text-gold-500 focus:ring-gold-500 w-4 h-4"
                    />
                    <div>
                      <p className="font-bold">{perm.description}</p>
                      <p className="text-[10px] text-gray-400">
                        {perm.resource}:{perm.action}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-950 font-bold text-xs hover:opacity-90 transition-all shadow-sm"
            >
              Save Custom Role
            </button>
          </div>
        </form>
      </section>

      {/* Invite Staff Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-navy-800 rounded-2xl p-5 shadow-2xl border border-gray-100 dark:border-navy-700 w-full max-w-lg max-h-[90vh] flex flex-col gap-3 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-navy-700 shrink-0">
              <h3 className="font-bold text-base text-navy-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-gold-500" />
                {editingStaff ? "Edit Staff Member" : "Add New Staff Member"}
              </h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const currentUser = useAuthStore.getState().user;
                const bizProfile = getBusinessProfile();
                const resolvedTenantId = currentUser?.tenant?.id || editingStaff?.tenantId;
                const resolvedTenantName =
                  currentUser?.tenant?.name || bizProfile?.name || editingStaff?.tenantName || "NEXORA POS";
                const resolvedCreator = currentUser?.email || editingStaff?.createdByEmail;

                if (editingStaff) {
                  updateUsers((prev) =>
                    prev.map((u) =>
                      u.id === editingStaff.id
                        ? {
                            ...u,
                            name: staffForm.name.trim(),
                            email: staffForm.email.trim(),
                            phone: staffForm.phone.trim(),
                            roleName: staffForm.roleName,
                            branchName: staffForm.branchName,
                            password: staffForm.password || u.password,
                            allowedModules: { ...staffForm.allowedModules },
                            tenantId: resolvedTenantId,
                            tenantName: resolvedTenantName,
                            createdByEmail: resolvedCreator,
                          }
                        : u
                    )
                  );
                  toast.success(`Updated staff member ${staffForm.name}`);
                  setEditingStaff(null);
                  setShowInviteModal(false);
                  return;
                }

                const newStaff: StaffUser = {
                  id: `u-${Date.now()}`,
                  name: staffForm.name.trim(),
                  email: staffForm.email.trim(),
                  phone: staffForm.phone.trim() || "+880 1710-000000",
                  status: "ACTIVE",
                  roleName: staffForm.roleName,
                  branchName: staffForm.branchName,
                  lastLogin: "Never",
                  password: staffForm.password,
                  allowedModules: { ...staffForm.allowedModules },
                  tenantId: resolvedTenantId,
                  tenantName: resolvedTenantName,
                  createdByEmail: resolvedCreator,
                };
                updateUsers((prev) => [newStaff, ...prev]);
                setShowInviteModal(false);
                setStaffForm({
                  name: "",
                  email: "",
                  password: "Password@123",
                  phone: "",
                  roleName: "Senior Cashier",
                  branchName: "Banani Flagship Lounge",
                  allowedModules: { ...DEFAULT_STAFF_MODULES },
                });
                toast.success(`Staff member "${newStaff.name}" added & synced!`);
                void api.post("/api/v1/users", staffForm).catch(() => {});
              }}
              className="flex flex-col flex-1 min-h-0 gap-3"
            >
              <div className="overflow-y-auto flex-1 pr-1 space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                  Full Legal Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mahfuzur Rahman"
                  value={staffForm.name}
                  onChange={(e) => setStaffForm((s) => ({ ...s, name: e.target.value }))}
                  className={inputCls}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                  Email Address (Login ID)
                </label>
                <input
                  type="email"
                  placeholder="mahfuz@nexora.com"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm((s) => ({ ...s, email: e.target.value }))}
                  className={inputCls}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                  Mobile Number (for OTP)
                </label>
                <input
                  type="text"
                  placeholder="+880 1711..."
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm((s) => ({ ...s, phone: e.target.value }))}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    System Role
                  </label>
                  <select
                    value={staffForm.roleName}
                    onChange={(e) => setStaffForm((s) => ({ ...s, roleName: e.target.value }))}
                    className={inputCls}
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                    Assigned Branch
                  </label>
                  <select
                    value={staffForm.branchName}
                    onChange={(e) => setStaffForm((s) => ({ ...s, branchName: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="All Outlets">All Outlets</option>
                    <option value="Banani Flagship Lounge">Banani Flagship Lounge</option>
                    <option value="Gulshan-2 Executive Club">Gulshan-2 Executive Club</option>
                    <option value="Dhanmondi Lakeside Café">Dhanmondi Lakeside Café</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1">
                  Default Temporary Password
                </label>
                <input
                  type="text"
                  value={staffForm.password}
                  onChange={(e) => setStaffForm((s) => ({ ...s, password: e.target.value }))}
                  className={inputCls}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-navy-200 mb-1.5">
                  Module Access (অ্যাক্সেস অনুমোদন — Inventory, POS, KDS...)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2.5 rounded-xl border border-gray-200 dark:border-navy-700 bg-gray-50 dark:bg-navy-900/60">
                  {([
                    ["pos", "POS Terminal"],
                    ["inventory", "Inventory & Stock"],
                    ["kds", "Kitchen / Barista"],
                    ["products", "Products & Menu"],
                    ["orders", "Orders & Bills"],
                    ["tables", "Tables"],
                    ["customers", "Customers"],
                    ["accounting", "Accounting & OpEx"],
                    ["reports", "Reports & P&L"],
                    ["aiAdvisor", "AI Advisor"],
                    ["employees", "Employees"],
                    ["settings", "Settings"],
                  ] as const).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-1.5 text-[11px] font-semibold text-navy-900 dark:text-navy-100 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(staffForm.allowedModules[key])}
                        onChange={(e) =>
                          setStaffForm((s) => ({
                            ...s,
                            allowedModules: {
                              ...s.allowedModules,
                              [key]: e.target.checked,
                            },
                          }))
                        }
                        className="rounded border-gray-300 text-gold-500 focus:ring-gold-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-navy-700 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-navy-600 text-xs font-bold text-gray-600 dark:text-navy-300 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createStaffMutation.isPending}
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 font-bold text-xs shadow-md transition-all"
                >
                  {editingStaff
                    ? "Save Changes"
                    : createStaffMutation.isPending
                    ? "Inviting..."
                    : "Confirm & Invite"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// NEXORA POS — Database Seed Script
// Seeds: Super Admin, System Permissions, Default Plan, Sample Tenant
import { PrismaClient, IndustryMode, TenantStatus, UserStatus, AccountType, NormalBalance } from "@prisma/client";
import * as bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting NEXORA POS database seed...");

  // ---- 1. SYSTEM PERMISSIONS ----
  console.log("Seeding permissions...");
  const permissionDefs = [
    { resource: "products",   action: "read" },
    { resource: "products",   action: "write" },
    { resource: "products",   action: "delete" },
    { resource: "categories", action: "read" },
    { resource: "categories", action: "write" },
    { resource: "orders",     action: "create" },
    { resource: "orders",     action: "read" },
    { resource: "orders",     action: "void" },
    { resource: "orders",     action: "refund" },
    { resource: "payments",   action: "process" },
    { resource: "payments",   action: "read" },
    { resource: "inventory",  action: "read" },
    { resource: "inventory",  action: "adjust" },
    { resource: "inventory",  action: "transfer" },
    { resource: "reports",    action: "sales" },
    { resource: "reports",    action: "financial" },
    { resource: "reports",    action: "analytics" },
    { resource: "accounting", action: "read" },
    { resource: "accounting", action: "post" },
    { resource: "users",      action: "manage" },
    { resource: "roles",      action: "manage" },
    { resource: "settings",   action: "manage" },
    { resource: "branches",   action: "manage" },
    { resource: "employees",  action: "read" },
    { resource: "employees",  action: "write" },
    { resource: "payroll",    action: "process" },
    { resource: "suppliers",  action: "read" },
    { resource: "suppliers",  action: "write" },
    { resource: "purchases",  action: "read" },
    { resource: "purchases",  action: "write" },
    { resource: "customers",  action: "read" },
    { resource: "customers",  action: "write" },
    { resource: "loyalty",    action: "read" },
    { resource: "loyalty",    action: "manage" },
    { resource: "ai",         action: "access" },
    { resource: "tables",     action: "manage" },
    { resource: "kitchen",    action: "view" },
    { resource: "kitchen",    action: "bump" },
  ];

  for (const p of permissionDefs) {
    await prisma.permission.upsert({
      where: { resource_action: { resource: p.resource, action: p.action } },
      create: { resource: p.resource, action: p.action, description: `${p.action} ${p.resource}` },
      update: {},
    });
  }
  console.log(`  ${permissionDefs.length} permissions seeded.`);

  // ---- 2. PLANS ----
  console.log("Seeding subscription plans...");
  const plans = [
    { name: "Starter", slug: "starter", monthlyPrice: "990", annualPrice: "9900", maxBranches: 1, maxUsers: 5, maxProducts: 500 },
    { name: "Pro",     slug: "pro",     monthlyPrice: "2490", annualPrice: "24900", maxBranches: 5, maxUsers: 25, maxProducts: 5000 },
    { name: "Enterprise", slug: "enterprise", monthlyPrice: "5990", annualPrice: "59900", maxBranches: 999, maxUsers: 999, maxProducts: 999999 },
  ];
  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { slug: plan.slug },
      create: { ...plan, monthlyPrice: plan.monthlyPrice, annualPrice: plan.annualPrice, features: {} },
      update: {},
    });
  }
  console.log("  3 plans seeded.");

  // ---- 3. SUPER ADMIN USER ----
  console.log("Seeding super admin...");
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL ?? "admin@nexorapos.com";
  const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD ?? "NexoraSuperAdmin@2026";
  const passwordHash = await bcrypt.hash(superAdminPassword, 12);

  await prisma.user.upsert({
    where: { email: superAdminEmail },
    create: {
      email: superAdminEmail,
      name: "NEXORA Super Admin",
      passwordHash,
      isSuperAdmin: true,
      status: UserStatus.ACTIVE,
    },
    update: {},
  });
  console.log(`  Super admin created: ${superAdminEmail}`);

  // ---- 4. DEMO TENANT ----
  console.log("Seeding demo tenant...");
  const demoTenant = await prisma.tenant.upsert({
    where: { slug: "demo-coffee" },
    create: {
      name: "Demo Coffee Shop",
      slug: "demo-coffee",
      email: "owner@democoffee.com",
      status: TenantStatus.TRIAL,
      industryMode: IndustryMode.CAFE,
      timezone: "Asia/Dhaka",
      currency: "BDT",
      currencySymbol: "?",
      language: "en",
    },
    update: {},
  });

  // Create demo branch
  const demoBranch = await prisma.branch.upsert({
    where: { id: "00000000-0000-0000-0000-000000000001" },
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      tenantId: demoTenant.id,
      name: "Main Branch",
      type: "MAIN",
      isDefault: true,
      address: "Dhaka, Bangladesh",
      timezone: "Asia/Dhaka",
      currency: "BDT",
    },
    update: {},
  });

  // Create demo roles
  const allPermissions = await prisma.permission.findMany();
  const permByCode = (resource: string, action: string) =>
    allPermissions.find((p) => p.resource === resource && p.action === action);

  const ownerRole = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: demoTenant.id, name: "Owner" } },
    create: { tenantId: demoTenant.id, name: "Owner", isSystem: true, description: "Full access to all features" },
    update: {},
  });

  // Grant all permissions to Owner
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: ownerRole.id, permissionId: perm.id } },
      create: { roleId: ownerRole.id, permissionId: perm.id },
      update: {},
    });
  }

  const cashierRole = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: demoTenant.id, name: "Cashier" } },
    create: { tenantId: demoTenant.id, name: "Cashier", isSystem: true, description: "POS terminal access" },
    update: {},
  });
  const cashierPerms = ["orders:create", "orders:read", "products:read", "categories:read", "payments:process", "payments:read", "customers:read", "customers:write"];
  for (const cp of cashierPerms) {
    const [res, act] = cp.split(":");
    const perm = permByCode(res, act);
    if (perm) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: cashierRole.id, permissionId: perm.id } },
        create: { roleId: cashierRole.id, permissionId: perm.id },
        update: {},
      });
    }
  }

  // Create demo owner user
  const ownerEmail = "owner@democoffee.com";
  const ownerHash = await bcrypt.hash("DemoOwner@2026", 12);
  const ownerUser = await prisma.user.upsert({
    where: { email: ownerEmail },
    create: {
      tenantId: demoTenant.id,
      email: ownerEmail,
      name: "Demo Owner",
      passwordHash: ownerHash,
      status: UserStatus.ACTIVE,
    },
    update: {},
  });

  const existingRole = await prisma.userRole.findFirst({
    where: { userId: ownerUser.id, roleId: ownerRole.id, branchId: null },
  });
  if (!existingRole) {
    await prisma.userRole.create({
      data: { userId: ownerUser.id, roleId: ownerRole.id },
    });
  }

  // ---- 5. CHART OF ACCOUNTS ----
  console.log("Seeding Chart of Accounts...");
  const accounts = [
    // Assets
    { code: "1000", name: "Assets",             type: AccountType.ASSET,     normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "1001", name: "Cash",               type: AccountType.ASSET,     normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "1002", name: "Bank Account",       type: AccountType.ASSET,     normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "1100", name: "Accounts Receivable",type: AccountType.ASSET,     normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "1200", name: "Inventory",          type: AccountType.ASSET,     normalBalance: NormalBalance.DEBIT,  isSystem: true },
    // Liabilities
    { code: "2000", name: "Liabilities",        type: AccountType.LIABILITY, normalBalance: NormalBalance.CREDIT, isSystem: true },
    { code: "2001", name: "Accounts Payable",   type: AccountType.LIABILITY, normalBalance: NormalBalance.CREDIT, isSystem: true },
    { code: "2100", name: "Sales Tax Payable",  type: AccountType.LIABILITY, normalBalance: NormalBalance.CREDIT, isSystem: true },
    // Equity
    { code: "3000", name: "Equity",             type: AccountType.EQUITY,    normalBalance: NormalBalance.CREDIT, isSystem: true },
    { code: "3001", name: "Owner Equity",       type: AccountType.EQUITY,    normalBalance: NormalBalance.CREDIT, isSystem: true },
    { code: "3900", name: "Retained Earnings",  type: AccountType.EQUITY,    normalBalance: NormalBalance.CREDIT, isSystem: true },
    // Revenue
    { code: "4000", name: "Revenue",            type: AccountType.REVENUE,   normalBalance: NormalBalance.CREDIT, isSystem: true },
    { code: "4001", name: "Sales Revenue",      type: AccountType.REVENUE,   normalBalance: NormalBalance.CREDIT, isSystem: true },
    { code: "4002", name: "Service Charges",    type: AccountType.REVENUE,   normalBalance: NormalBalance.CREDIT, isSystem: true },
    // COGS
    { code: "5000", name: "Cost of Goods Sold", type: AccountType.COGS,      normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "5001", name: "COGS - Products",    type: AccountType.COGS,      normalBalance: NormalBalance.DEBIT,  isSystem: true },
    // Expenses
    { code: "6000", name: "Operating Expenses", type: AccountType.EXPENSE,   normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "6001", name: "General Expenses",   type: AccountType.EXPENSE,   normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "6100", name: "Payroll Expense",    type: AccountType.EXPENSE,   normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "6200", name: "Rent Expense",       type: AccountType.EXPENSE,   normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "6300", name: "Utility Expense",    type: AccountType.EXPENSE,   normalBalance: NormalBalance.DEBIT,  isSystem: true },
    { code: "6400", name: "Depreciation",       type: AccountType.EXPENSE,   normalBalance: NormalBalance.DEBIT,  isSystem: true },
  ];

  for (const acc of accounts) {
    await prisma.account.upsert({
      where: { tenantId_code: { tenantId: demoTenant.id, code: acc.code } },
      create: { ...acc, tenantId: demoTenant.id },
      update: {},
    });
  }
  console.log(`  ${accounts.length} accounts seeded.`);

  // ---- 6. SAMPLE PRODUCTS (Cafe Mode) ----
  console.log("Seeding sample cafe products...");
  const beverageCat = await prisma.category.upsert({
    where: { tenantId_name: { tenantId: demoTenant.id, name: "Beverages" } },
    create: { tenantId: demoTenant.id, name: "Beverages", namebn: "??????", color: "#6F4E37", sortOrder: 1 },
    update: {},
  });
  const foodCat = await prisma.category.upsert({
    where: { tenantId_name: { tenantId: demoTenant.id, name: "Food" } },
    create: { tenantId: demoTenant.id, name: "Food", namebn: "?????", color: "#E67E22", sortOrder: 2 },
    update: {},
  });

  const sampleProducts = [
    { name: "Espresso",    namebn: "????????",    categoryId: beverageCat.id, basePrice: "150", costPrice: "30",  taxRate: "0", unit: "cup",  isFavorite: true },
    { name: "Cappuccino",  namebn: "??????????",  categoryId: beverageCat.id, basePrice: "220", costPrice: "55",  taxRate: "0", unit: "cup",  isFavorite: true },
    { name: "Latte",       namebn: "????",        categoryId: beverageCat.id, basePrice: "250", costPrice: "60",  taxRate: "0", unit: "cup",  isFavorite: true },
    { name: "Cold Brew",   namebn: "????? ????",  categoryId: beverageCat.id, basePrice: "280", costPrice: "70",  taxRate: "0", unit: "cup",  isFavorite: false },
    { name: "Croissant",   namebn: "??????????",   categoryId: foodCat.id,     basePrice: "180", costPrice: "80",  taxRate: "0", unit: "pcs",  isFavorite: true },
    { name: "Cheesecake",  namebn: "??????",      categoryId: foodCat.id,     basePrice: "320", costPrice: "140", taxRate: "0", unit: "slice",isFavorite: false },
  ];

  for (const p of sampleProducts) {
    await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: demoTenant.id, sku: p.name.toLowerCase().replace(/ /g, "-") } },
      create: {
        tenantId: demoTenant.id,
        sku: p.name.toLowerCase().replace(/ /g, "-"),
        isActive: true,
        trackInventory: true,
        type: "SIMPLE",
        ...p,
      },
      update: {},
    });
  }
  console.log(`  ${sampleProducts.length} sample products seeded.`);

  // ---- 7. DEMO WAREHOUSE ----
  await prisma.warehouse.upsert({
    where: { id: "00000000-0000-0000-0000-000000000002" },
    create: {
      id: "00000000-0000-0000-0000-000000000002",
      tenantId: demoTenant.id,
      branchId: demoBranch.id,
      name: "Main Store",
      type: "GENERAL",
      isDefault: true,
    },
    update: {},
  });

  console.log("\nSeed complete!");
  console.log("Demo credentials:");
  console.log("  Super Admin: admin@nexorapos.com / NexoraSuperAdmin@2026");
  console.log("  Tenant Owner: owner@democoffee.com / DemoOwner@2026");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());

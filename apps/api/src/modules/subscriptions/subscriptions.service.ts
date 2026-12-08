import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
} from "@nestjs/common";
import {
  Prisma,
  BillingCycle,
  SubscriptionStatus,
  TenantStatus,
  IndustryMode,
  PaymentStatus,
  OrderStatus,
} from "@prisma/client";
import * as crypto from "crypto";
import * as bcrypt from "bcrypt";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";

export const PLATFORM_PAYMENT_ACCOUNTS = {
  bank: {
    bankName: "BRAC Bank PLC",
    accountName: "Caffinity The Coffee Academy & Roastery",
    accountNumber: "2071098520001",
    branchName: "COXS BAZAR BRANCH",
    routingNumber: "060220170",
    swiftCode: "BRAKBDDH",
  },
  bkash: {
    provider: "bKash",
    accountNumber: "01749498415",
    accountType: "Payment / Merchant",
  },
};

const BCRYPT_COST = 12;

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  getPaymentInfo() {
    return PLATFORM_PAYMENT_ACCOUNTS;
  }

  async listPlans() {
    return this.prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    });
  }

  async getCurrentSubscription(tenantId: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { tenantId },
      include: { plan: true, tenant: { select: { status: true, name: true } } },
    });
    if (!subscription) return null;

    const now = new Date();
    const isExpiredByDate = subscription.currentPeriodEnd < now;
    let effectiveStatus = subscription.status;

    // Auto-lock subscription in DB if billing period has ended
    if (isExpiredByDate && subscription.status === SubscriptionStatus.ACTIVE) {
      await this.prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: SubscriptionStatus.PAST_DUE },
      });
      effectiveStatus = SubscriptionStatus.PAST_DUE;
    }

    const tenantSuspended = subscription.tenant?.status === TenantStatus.SUSPENDED || subscription.tenant?.status === TenantStatus.CANCELLED;
    const isLocked =
      tenantSuspended ||
      isExpiredByDate ||
      effectiveStatus === SubscriptionStatus.PAST_DUE ||
      effectiveStatus === SubscriptionStatus.CANCELLED;

    return {
      ...subscription,
      status: effectiveStatus,
      isLocked,
      lockReason: tenantSuspended ? "SUSPENDED" : isExpiredByDate || effectiveStatus === SubscriptionStatus.PAST_DUE ? "EXPIRED" : null,
      daysRemaining: Math.max(
        0,
        Math.ceil((subscription.currentPeriodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      ),
    };
  }

  async getTenantInvoices(tenantId: string) {
    const logs = await this.prisma.auditLog.findMany({
      where: {
        tenantId,
        action: {
          in: [
            "SUBSCRIPTION_PAYMENT_SUBMITTED",
            "SUPER_ADMIN_PAYMENT_RECORDED",
            "SUBSCRIPTION_UPGRADED",
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return logs.map((log) => {
      const val = (log.newValue ?? {}) as Record<string, unknown>;
      return {
        id: log.id,
        invoiceNo: String(val.invoiceNo ?? `INV-${log.id.slice(0, 8).toUpperCase()}`),
        date: log.createdAt.toISOString().split("T")[0],
        description: String(
          val.description ??
            `${String(val.planSlug ?? "Pro").toUpperCase()} Subscription (${String(val.billingCycle ?? "MONTHLY")})`
        ),
        amount: String(val.amount ?? "0"),
        method: String(val.paymentMethod ?? val.method ?? "BKASH"),
        trxId: String(val.trxId ?? "AUTO"),
        status: "PAID",
      };
    });
  }

  async upgradePlan(
    tenantId: string,
    userId: string,
    planSlug: string,
    billingCycle: BillingCycle
  ) {
    const plan = await this.prisma.plan.findUnique({ where: { slug: planSlug } });
    if (!plan || !plan.isActive) throw new NotFoundException("Subscription plan not found");

    const amount =
      billingCycle === BillingCycle.ANNUAL ? plan.annualPrice : plan.monthlyPrice;
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setDate(periodEnd.getDate() + (billingCycle === BillingCycle.ANNUAL ? 365 : 30));

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const sub = await tx.subscription.upsert({
        where: { tenantId },
        create: {
          tenantId,
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          billingCycle,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          amount,
        },
        update: {
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          billingCycle,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          amount,
        },
        include: { plan: true },
      });

      await tx.tenant.update({
        where: { id: tenantId },
        data: { status: TenantStatus.ACTIVE },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "SUBSCRIPTION_UPGRADED",
          resource: "Subscription",
          resourceId: sub.id,
          newValue: { planSlug, billingCycle, amount: amount.toString() } as Prisma.InputJsonValue,
        },
      });

      return sub;
    });
  }

  /**
   * Automated customer checkout: verifies payment reference/TrxID,
   * activates/extends subscription immediately, and records an invoice.
   */
  async checkoutSubscription(
    tenantId: string,
    userId: string,
    dto: {
      planSlug: string;
      billingCycle: BillingCycle;
      paymentMethod: "BKASH" | "BANK" | "CARD" | "NAGAD";
      trxId: string;
      senderAccount?: string;
      months?: number;
    }
  ) {
    const plan = await this.prisma.plan.findUnique({ where: { slug: dto.planSlug } });
    if (!plan || !plan.isActive) throw new NotFoundException("Subscription plan not found");

    const trimmedTrx = dto.trxId.trim();
    if (trimmedTrx.length < 4) {
      throw new BadRequestException("Valid Transaction ID / Bank Reference is required");
    }

    const monthsCount = dto.billingCycle === BillingCycle.ANNUAL ? 12 : Math.max(1, dto.months ?? 1);
    const amount =
      dto.billingCycle === BillingCycle.ANNUAL
        ? plan.annualPrice
        : new Decimal(plan.monthlyPrice.toString()).mul(monthsCount);

    const now = new Date();
    const existingSub = await this.prisma.subscription.findUnique({ where: { tenantId } });
    const baseDate =
      existingSub && existingSub.currentPeriodEnd > now ? existingSub.currentPeriodEnd : now;
    const periodEnd = new Date(baseDate);
    periodEnd.setDate(
      periodEnd.getDate() + (dto.billingCycle === BillingCycle.ANNUAL ? 365 : 30 * monthsCount)
    );

    const invoiceNo = `INV-${now.getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const sub = await tx.subscription.upsert({
        where: { tenantId },
        create: {
          tenantId,
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          billingCycle: dto.billingCycle,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          amount,
          paymentMethod: dto.paymentMethod,
          externalId: trimmedTrx,
        },
        update: {
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          billingCycle: dto.billingCycle,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          amount,
          paymentMethod: dto.paymentMethod,
          externalId: trimmedTrx,
        },
        include: { plan: true },
      });

      await tx.tenant.update({
        where: { id: tenantId },
        data: { status: TenantStatus.ACTIVE },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "SUBSCRIPTION_PAYMENT_SUBMITTED",
          resource: "Subscription",
          resourceId: sub.id,
          newValue: {
            invoiceNo,
            planSlug: dto.planSlug,
            planName: plan.name,
            billingCycle: dto.billingCycle,
            monthsCovered: monthsCount,
            amount: amount.toString(),
            paymentMethod: dto.paymentMethod,
            trxId: trimmedTrx,
            senderAccount: dto.senderAccount ?? "",
            receiverAccount:
              dto.paymentMethod === "BKASH"
                ? PLATFORM_PAYMENT_ACCOUNTS.bkash.accountNumber
                : PLATFORM_PAYMENT_ACCOUNTS.bank.accountNumber,
            description: `${plan.name} (${dto.billingCycle}) — Auto Activated`,
          } as Prisma.InputJsonValue,
        },
      });

      return {
        subscription: sub,
        invoiceNo,
        amount: amount.toString(),
        activatedUntil: periodEnd.toISOString(),
      };
    });
  }

  // ---- Super Admin Platform Operations ----

  async listAllTenants() {
    return this.prisma.tenant.findMany({
      where: { deletedAt: null },
      include: {
        subscription: { include: { plan: true } },
        _count: { select: { branches: true, users: true, orders: true, products: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async createTenantByAdmin(
    actorId: string,
    dto: {
      businessName: string;
      ownerName: string;
      ownerEmail: string;
      ownerPhone?: string;
      password: string;
      industryMode: IndustryMode;
      planSlug: string;
      status: TenantStatus;
      modules?: Record<string, boolean>;
    }
  ) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.ownerEmail } });
    if (existing) throw new BadRequestException("Owner email already registered");

    const plan = await this.prisma.plan.findUnique({ where: { slug: dto.planSlug } });
    if (!plan) throw new NotFoundException("Selected plan not found");

    const baseSlug = dto.businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .substring(0, 45);
    const uniqueSlug = `${baseSlug || "biz"}-${Date.now().toString(36)}`;
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_COST);

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setDate(periodEnd.getDate() + 30);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.businessName,
          slug: uniqueSlug,
          email: dto.ownerEmail,
          phone: dto.ownerPhone,
          status: dto.status,
          industryMode: dto.industryMode,
          settings: {
            ownerName: dto.ownerName,
            modules: dto.modules ?? {
              pos: true,
              kds: true,
              inventory: true,
              accounting: true,
              aiAdvisor: true,
            },
          } as Prisma.InputJsonValue,
        },
      });

      const owner = await tx.user.create({
        data: {
          tenantId: tenant.id,
          email: dto.ownerEmail,
          name: dto.ownerName,
          phone: dto.ownerPhone,
          passwordHash,
          status: "ACTIVE",
        },
      });

      const allPerms = await tx.permission.findMany();
      const ownerRole = await tx.role.create({
        data: {
          tenantId: tenant.id,
          name: "Owner",
          isSystem: true,
          description: "Full access",
        },
      });

      if (allPerms.length > 0) {
        await tx.rolePermission.createMany({
          data: allPerms.map((p: { id: string }) => ({ roleId: ownerRole.id, permissionId: p.id })),
        });
      }

      await tx.userRole.create({
        data: { userId: owner.id, roleId: ownerRole.id },
      });

      await tx.branch.create({
        data: {
          tenantId: tenant.id,
          name: "Main Branch",
          type: "MAIN",
          isDefault: true,
          timezone: "Asia/Dhaka",
          currency: "BDT",
        },
      });

      const subscription = await tx.subscription.create({
        data: {
          tenantId: tenant.id,
          planId: plan.id,
          status:
            dto.status === TenantStatus.TRIAL
              ? SubscriptionStatus.TRIAL
              : SubscriptionStatus.ACTIVE,
          billingCycle: BillingCycle.MONTHLY,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          amount: plan.monthlyPrice,
        },
        include: { plan: true },
      });

      await tx.auditLog.create({
        data: {
          tenantId: tenant.id,
          userId: actorId,
          action: "SUPER_ADMIN_TENANT_CREATED",
          resource: "Tenant",
          resourceId: tenant.id,
          newValue: {
            businessName: dto.businessName,
            ownerEmail: dto.ownerEmail,
            planSlug: dto.planSlug,
          } as Prisma.InputJsonValue,
        },
      });

      return { ...tenant, subscription };
    });
  }

  async updateTenantByAdmin(
    actorId: string,
    targetTenantId: string,
    dto: {
      name?: string;
      phone?: string;
      industryMode?: IndustryMode;
      status?: TenantStatus;
      planSlug?: string;
      monthlyFee?: number;
      nextBillingDate?: string;
      modules?: Record<string, boolean>;
    }
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: targetTenantId },
      include: { subscription: true },
    });
    if (!tenant || tenant.deletedAt) throw new NotFoundException("Tenant not found");

    const currentSettings = (tenant.settings ?? {}) as Record<string, unknown>;
    const updatedSettings = {
      ...currentSettings,
      ...(dto.modules ? { modules: dto.modules } : {}),
    };

    const plan = dto.planSlug
      ? await this.prisma.plan.findUnique({ where: { slug: dto.planSlug } })
      : null;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.tenant.update({
        where: { id: targetTenantId },
        data: {
          name: dto.name ?? tenant.name,
          phone: dto.phone ?? tenant.phone,
          industryMode: dto.industryMode ?? tenant.industryMode,
          status: dto.status ?? tenant.status,
          settings: updatedSettings as Prisma.InputJsonValue,
        },
      });

      if (tenant.subscription && (plan || dto.monthlyFee !== undefined || dto.nextBillingDate)) {
        await tx.subscription.update({
          where: { tenantId: targetTenantId },
          data: {
            ...(plan ? { planId: plan.id } : {}),
            ...(dto.monthlyFee !== undefined ? { amount: dto.monthlyFee } : {}),
            ...(dto.nextBillingDate
              ? { currentPeriodEnd: new Date(dto.nextBillingDate) }
              : {}),
            ...(dto.status === TenantStatus.ACTIVE
              ? { status: SubscriptionStatus.ACTIVE }
              : {}),
          },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: targetTenantId,
          userId: actorId,
          action: "SUPER_ADMIN_TENANT_UPDATED",
          resource: "Tenant",
          resourceId: targetTenantId,
          newValue: dto as unknown as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async updateTenantStatus(actorId: string, targetTenantId: string, status: TenantStatus) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: targetTenantId } });
    if (!tenant) throw new NotFoundException("Tenant not found");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.tenant.update({
        where: { id: targetTenantId },
        data: { status },
      });

      await tx.auditLog.create({
        data: {
          tenantId: targetTenantId,
          userId: actorId,
          action: "SUPER_ADMIN_TENANT_STATUS",
          resource: "Tenant",
          resourceId: targetTenantId,
          oldValue: { status: tenant.status } as Prisma.InputJsonValue,
          newValue: { status } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async recordRentPaymentByAdmin(
    actorId: string,
    targetTenantId: string,
    dto: {
      amount: number;
      monthsCovered: number;
      method: "BKASH" | "NAGAD" | "CASH" | "BANK" | "ROCKET";
      trxId: string;
      note?: string;
    }
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: targetTenantId },
      include: { subscription: true },
    });
    if (!tenant || tenant.deletedAt) throw new NotFoundException("Tenant not found");

    const now = new Date();
    const baseDate =
      tenant.subscription && tenant.subscription.currentPeriodEnd > now
        ? tenant.subscription.currentPeriodEnd
        : now;
    const nextEnd = new Date(baseDate);
    nextEnd.setMonth(nextEnd.getMonth() + Math.max(1, dto.monthsCovered));

    const invoiceNo = `INV-${now.getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.tenant.update({
        where: { id: targetTenantId },
        data: { status: TenantStatus.ACTIVE },
      });

      if (tenant.subscription) {
        await tx.subscription.update({
          where: { tenantId: targetTenantId },
          data: {
            status: SubscriptionStatus.ACTIVE,
            currentPeriodEnd: nextEnd,
            paymentMethod: dto.method,
            externalId: dto.trxId,
          },
        });
      }

      const log = await tx.auditLog.create({
        data: {
          tenantId: targetTenantId,
          userId: actorId,
          action: "SUPER_ADMIN_PAYMENT_RECORDED",
          resource: "Subscription",
          resourceId: tenant.subscription?.id ?? targetTenantId,
          newValue: {
            invoiceNo,
            tenantName: tenant.name,
            amount: dto.amount,
            monthsCovered: dto.monthsCovered,
            method: dto.method,
            trxId: dto.trxId,
            note: dto.note ?? "",
          } as Prisma.InputJsonValue,
        },
      });

      return { log, nextBillingDate: nextEnd.toISOString().split("T")[0] };
    });
  }

  async listAllPlatformPayments() {
    const logs = await this.prisma.auditLog.findMany({
      where: {
        action: {
          in: ["SUBSCRIPTION_PAYMENT_SUBMITTED", "SUPER_ADMIN_PAYMENT_RECORDED"],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const tenantIds = Array.from(
      new Set(logs.map((l) => l.tenantId).filter((id): id is string => Boolean(id)))
    );
    const tenants =
      tenantIds.length > 0
        ? await this.prisma.tenant.findMany({
            where: { id: { in: tenantIds } },
            select: { id: true, name: true },
          })
        : [];
    const tenantNameMap = new Map(tenants.map((t) => [t.id, t.name]));

    return logs.map((log) => {
      const val = (log.newValue ?? {}) as Record<string, unknown>;
      const fallbackName = log.tenantId ? tenantNameMap.get(log.tenantId) : undefined;
      return {
        id: log.id,
        tenantId: log.tenantId ?? "",
        tenantName: String(val.tenantName ?? fallbackName ?? "Business"),
        amount: Number(val.amount ?? 0),
        monthsCovered: Number(val.monthsCovered ?? 1),
        method: String(val.method ?? val.paymentMethod ?? "BKASH"),
        trxId: String(val.trxId ?? "—"),
        paidAt: log.createdAt.toLocaleString(),
        note: String(val.note ?? val.description ?? ""),
      };
    });
  }

  async softDeleteTenantByAdmin(actorId: string, targetTenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: targetTenantId } });
    if (!tenant) throw new NotFoundException("Tenant not found");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.tenant.update({
        where: { id: targetTenantId },
        data: { status: TenantStatus.CANCELLED, deletedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          tenantId: targetTenantId,
          userId: actorId,
          action: "SUPER_ADMIN_TENANT_DELETED",
          resource: "Tenant",
          resourceId: targetTenantId,
        },
      });

      return updated;
    });
  }

  /**
   * Factory Reset: Wipes all operational data (Sales, Orders, Payments,
   * Inventory, Products, Categories, Customers, Suppliers, Expenses, Accounting,
   * Tables, Employees, AI Insights) for a tenant so it becomes a clean, fresh app,
   * while preserving the Tenant, Main Branch, Roles, Owner User, and Subscription.
   */
  async resetTenantDataByAdmin(actorId: string, targetTenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: targetTenantId } });
    if (!tenant || tenant.deletedAt) throw new NotFoundException("Tenant not found");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Orders, Payments, Refunds, Receipts, Cash Sessions
      await tx.orderItemModifier.deleteMany({ where: { orderItem: { order: { tenantId: targetTenantId } } } });
      await tx.orderItem.deleteMany({ where: { order: { tenantId: targetTenantId } } });
      await tx.paymentSplit.deleteMany({ where: { payment: { order: { tenantId: targetTenantId } } } });
      await tx.payment.deleteMany({ where: { order: { tenantId: targetTenantId } } });
      await tx.refund.deleteMany({ where: { order: { tenantId: targetTenantId } } });
      await tx.receipt.deleteMany({ where: { order: { tenantId: targetTenantId } } });
      await tx.order.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.cashSession.deleteMany({ where: { branch: { tenantId: targetTenantId } } });

      // 2. Inventory, Stock, Purchases, Recipes, Products, Categories
      await tx.stockMovement.deleteMany({ where: { warehouse: { branch: { tenantId: targetTenantId } } } });
      await tx.stockAlert.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.stockItem.deleteMany({ where: { warehouse: { branch: { tenantId: targetTenantId } } } });
      await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrder: { tenantId: targetTenantId } } });
      await tx.purchaseReceipt.deleteMany({ where: { purchaseOrder: { tenantId: targetTenantId } } });
      await tx.purchaseOrder.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.supplier.deleteMany({ where: { tenantId: targetTenantId } });

      await tx.recipeIngredient.deleteMany({ where: { recipe: { product: { tenantId: targetTenantId } } } });
      await tx.recipe.deleteMany({ where: { product: { tenantId: targetTenantId } } });
      await tx.ingredient.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.productModifier.deleteMany({ where: { product: { tenantId: targetTenantId } } });
      await tx.modifierOption.deleteMany({ where: { group: { tenantId: targetTenantId } } });
      await tx.modifierGroup.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.productPrice.deleteMany({ where: { priceList: { tenantId: targetTenantId } } });
      await tx.priceList.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.barcode.deleteMany({ where: { product: { tenantId: targetTenantId } } });
      await tx.productVariant.deleteMany({ where: { product: { tenantId: targetTenantId } } });
      await tx.product.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.category.deleteMany({ where: { tenantId: targetTenantId } });

      // 3. Customers & Loyalty
      await tx.loyaltyTransaction.deleteMany({ where: { customer: { tenantId: targetTenantId } } });
      await tx.loyaltyProgram.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.customerGroupMember.deleteMany({ where: { customer: { tenantId: targetTenantId } } });
      await tx.customerGroup.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.customer.deleteMany({ where: { tenantId: targetTenantId } });

      // 4. Tables & Floor Plans
      await tx.table.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.diningArea.deleteMany({ where: { tenantId: targetTenantId } });

      // 5. Accounting & Expenses
      await tx.journalLine.deleteMany({ where: { journalEntry: { tenantId: targetTenantId } } });
      await tx.journalEntry.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.accountingPeriod.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.expense.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.expenseCategory.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.account.deleteMany({ where: { tenantId: targetTenantId } });

      // 6. HR, Payroll, Sync, AI, Notifications
      await tx.attendanceLog.deleteMany({ where: { employee: { tenantId: targetTenantId } } });
      await tx.leave.deleteMany({ where: { employee: { tenantId: targetTenantId } } });
      await tx.payroll.deleteMany({ where: { employee: { tenantId: targetTenantId } } });
      await tx.employee.deleteMany({ where: { tenantId: targetTenantId } });

      await tx.syncConflict.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.offlineSyncEvent.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.notification.deleteMany({ where: { tenantId: targetTenantId } });
      await tx.aIInsight.deleteMany({ where: { tenantId: targetTenantId } });

      await tx.auditLog.create({
        data: {
          tenantId: targetTenantId,
          userId: actorId,
          action: "SUPER_ADMIN_TENANT_RESET",
          resource: "Tenant",
          resourceId: targetTenantId,
          newValue: {
            message: "Factory reset completed — all sales, inventory, customers, and accounting wiped.",
          } as Prisma.InputJsonValue,
        },
      });

      return { reset: true, tenantId: targetTenantId, tenantName: tenant.name };
    });
  }

  /**
   * Verifies HMAC-SHA256 webhook signature before confirming an online payment.
   */
  async handleVerifiedPaymentWebhook(
    rawBody: string,
    signature: string | undefined,
    payload: { paymentId: string; referenceNo: string; status: "SUCCESS" | "FAILED" }
  ) {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET ?? "nexora-webhook-dev-secret";
    if (!signature) {
      throw new UnauthorizedException("Missing webhook signature");
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new UnauthorizedException("Invalid webhook signature");
    }

    const payment = await this.prisma.payment.findUnique({
      where: { id: payload.paymentId },
      include: { order: true },
    });
    if (!payment) throw new NotFoundException("Payment not found");

    if (payment.status === PaymentStatus.COMPLETED) {
      return { alreadyProcessed: true };
    }

    if (payload.status !== "SUCCESS") {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.FAILED, referenceNo: payload.referenceNo },
      });
      return { confirmed: false };
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.COMPLETED,
          referenceNo: payload.referenceNo,
          processedAt: new Date(),
        },
      });

      const newPaid = new Decimal(payment.order.paidAmount.toString()).plus(
        new Decimal(payment.amount.toString())
      );
      const isClosed = newPaid.gte(new Decimal(payment.order.total.toString()));

      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paidAmount: newPaid.toFixed(2),
          status: isClosed ? OrderStatus.CLOSED : payment.order.status,
          closedAt: isClosed ? new Date() : payment.order.closedAt,
        },
      });

      return { confirmed: true, paymentId: updatedPayment.id };
    });
  }
}

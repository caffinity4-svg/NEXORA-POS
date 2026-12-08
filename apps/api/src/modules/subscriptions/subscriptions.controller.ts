import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Headers,
  UseGuards,
} from "@nestjs/common";
import { BillingCycle, IndustryMode, TenantStatus } from "@prisma/client";
import { z } from "zod";
import { SubscriptionsService } from "./subscriptions.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { RolesGuard } from "../../guards/roles.guard";
import { Roles } from "../../decorators/roles.decorator";
import { Public } from "../../decorators/public.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import type { JwtPayload } from "@nexora/shared";

const UpgradeSchema = z.object({
  planSlug: z.string().min(1),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]).default("MONTHLY"),
});

const CheckoutSchema = z.object({
  planSlug: z.string().min(1),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]).default("MONTHLY"),
  paymentMethod: z.enum(["BKASH", "BANK", "CARD", "NAGAD"]).default("BKASH"),
  trxId: z.string().min(4),
  senderAccount: z.string().optional(),
  months: z.number().int().min(1).max(24).optional(),
});

const TenantStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "CANCELLED", "TRIAL"]),
});

const AdminCreateTenantSchema = z.object({
  businessName: z.string().min(2),
  ownerName: z.string().min(2),
  ownerEmail: z.string().email(),
  ownerPhone: z.string().optional(),
  password: z.string().min(6).default("Owner@2026"),
  industryMode: z
    .enum(["CAFE", "RESTAURANT", "SUPERMARKET", "RETAIL", "HOTEL", "BAKERY", "GENERAL"])
    .default("RESTAURANT"),
  planSlug: z.string().default("pro"),
  status: z.enum(["ACTIVE", "SUSPENDED", "CANCELLED", "TRIAL"]).default("ACTIVE"),
  modules: z.record(z.boolean()).optional(),
});

const AdminUpdateTenantSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  industryMode: z
    .enum(["CAFE", "RESTAURANT", "SUPERMARKET", "RETAIL", "HOTEL", "BAKERY", "GENERAL"])
    .optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "CANCELLED", "TRIAL"]).optional(),
  planSlug: z.string().optional(),
  monthlyFee: z.number().nonnegative().optional(),
  nextBillingDate: z.string().optional(),
  modules: z.record(z.boolean()).optional(),
});

const AdminPaymentSchema = z.object({
  amount: z.number().positive(),
  monthsCovered: z.number().int().min(1).max(24).default(1),
  method: z.enum(["BKASH", "NAGAD", "CASH", "BANK", "ROCKET"]).default("BKASH"),
  trxId: z.string().min(2),
  note: z.string().optional(),
});

const WebhookSchema = z.object({
  paymentId: z.string().uuid(),
  referenceNo: z.string().min(1),
  status: z.enum(["SUCCESS", "FAILED"]),
});

@Controller("subscriptions")
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Public()
  @Get("payment-info")
  getPaymentInfo() {
    return { success: true, data: this.subscriptionsService.getPaymentInfo() };
  }

  @Public()
  @Get("plans")
  async listPlans() {
    const plans = await this.subscriptionsService.listPlans();
    return { success: true, data: plans };
  }

  @Get("current")
  async getCurrent(@CurrentUser() user: JwtPayload) {
    const sub = await this.subscriptionsService.getCurrentSubscription(user.tid);
    return { success: true, data: sub };
  }

  @Get("status")
  async getStatus(@CurrentUser() user: JwtPayload) {
    const sub = await this.subscriptionsService.getCurrentSubscription(user.tid);
    return {
      success: true,
      data: sub
        ? {
            isLocked: sub.isLocked,
            lockReason: sub.lockReason,
            status: sub.status,
            expiresAt: sub.currentPeriodEnd,
            daysRemaining: sub.daysRemaining,
            planName: sub.plan?.name ?? "Pro Business",
            monthlyFee: sub.amount?.toString() ?? "1000",
          }
        : { isLocked: false, lockReason: null },
    };
  }

  @Get("invoices")
  async getInvoices(@CurrentUser() user: JwtPayload) {
    const invoices = await this.subscriptionsService.getTenantInvoices(user.tid);
    return { success: true, data: invoices };
  }

  @Post("upgrade")
  async upgrade(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = UpgradeSchema.parse(body);
    const sub = await this.subscriptionsService.upgradePlan(
      user.tid,
      user.sub,
      dto.planSlug,
      dto.billingCycle as BillingCycle
    );
    return { success: true, data: sub };
  }

  @Post("checkout")
  async checkout(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CheckoutSchema.parse(body);
    const result = await this.subscriptionsService.checkoutSubscription(
      user.tid,
      user.sub,
      {
        ...dto,
        billingCycle: dto.billingCycle as BillingCycle,
      }
    );
    return { success: true, data: result };
  }

  @Get("admin/tenants")
  @Roles("SuperAdmin")
  async listTenants() {
    const tenants = await this.subscriptionsService.listAllTenants();
    return { success: true, data: tenants };
  }

  @Post("admin/tenants")
  @Roles("SuperAdmin")
  async createTenant(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = AdminCreateTenantSchema.parse(body);
    const created = await this.subscriptionsService.createTenantByAdmin(user.sub, {
      ...dto,
      industryMode: dto.industryMode as IndustryMode,
      status: dto.status as TenantStatus,
    });
    return { success: true, data: created };
  }

  @Patch("admin/tenants/:id")
  @Roles("SuperAdmin")
  async updateTenant(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = AdminUpdateTenantSchema.parse(body);
    const updated = await this.subscriptionsService.updateTenantByAdmin(user.sub, id, {
      ...dto,
      industryMode: dto.industryMode as IndustryMode | undefined,
      status: dto.status as TenantStatus | undefined,
    });
    return { success: true, data: updated };
  }

  @Patch("admin/tenants/:id/status")
  @Roles("SuperAdmin")
  async updateTenantStatus(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = TenantStatusSchema.parse(body);
    const updated = await this.subscriptionsService.updateTenantStatus(
      user.sub,
      id,
      dto.status as TenantStatus
    );
    return { success: true, data: updated };
  }

  @Post("admin/tenants/:id/payments")
  @Roles("SuperAdmin")
  async recordRentPayment(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = AdminPaymentSchema.parse(body);
    const result = await this.subscriptionsService.recordRentPaymentByAdmin(user.sub, id, dto);
    return { success: true, data: result };
  }

  @Post("admin/tenants/:id/reset")
  @Roles("SuperAdmin")
  async resetTenantData(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const result = await this.subscriptionsService.resetTenantDataByAdmin(user.sub, id);
    return { success: true, data: result };
  }

  @Delete("admin/tenants/:id")
  @Roles("SuperAdmin")
  async deleteTenant(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const result = await this.subscriptionsService.softDeleteTenantByAdmin(user.sub, id);
    return { success: true, data: result };
  }

  @Get("admin/payments")
  @Roles("SuperAdmin")
  async listPlatformPayments() {
    const payments = await this.subscriptionsService.listAllPlatformPayments();
    return { success: true, data: payments };
  }

  @Public()
  @Post("webhooks/payment")
  async paymentWebhook(
    @Headers("x-webhook-signature") signature: string | undefined,
    @Body() body: unknown
  ) {
    const dto = WebhookSchema.parse(body);
    const result = await this.subscriptionsService.handleVerifiedPaymentWebhook(
      JSON.stringify(body),
      signature,
      dto
    );
    return { success: true, data: result };
  }
}

import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
} from "@nestjs/common";
import { PaymentsService } from "./payments.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import {
  CreatePaymentSchema,
  RefundSchema,
  CashSessionOpenSchema,
  CashSessionCloseSchema,
} from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("payments")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get("sessions/current")
  @RequirePermissions("payments:read")
  async getCurrentSession(
    @CurrentUser() user: JwtPayload,
    @Query("branchId") branchId?: string
  ) {
    const session = await this.paymentsService.getCurrentSession(
      user.tid,
      user.sub,
      branchId
    );
    return { success: true, data: session };
  }

  @Post("sessions/open")
  @RequirePermissions("payments:process")
  async openSession(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CashSessionOpenSchema.parse(body);
    const session = await this.paymentsService.openSession(user.tid, user.sub, dto);
    return { success: true, data: session };
  }

  @Post("sessions/:id/close")
  @RequirePermissions("payments:process")
  async closeSession(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = CashSessionCloseSchema.parse(body);
    const session = await this.paymentsService.closeSession(
      user.tid,
      user.sub,
      id,
      dto.closingBalance,
      dto.notes
    );
    return { success: true, data: session };
  }

  @Post()
  @RequirePermissions("payments:process")
  async processPayment(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreatePaymentSchema.parse(body);
    const payment = await this.paymentsService.processPayment(user.tid, user.sub, dto);
    return { success: true, data: payment };
  }

  @Post("refunds")
  @RequirePermissions("orders:refund")
  async createRefund(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = RefundSchema.parse(body);
    const refund = await this.paymentsService.createRefund(user.tid, user.sub, dto);
    return { success: true, data: refund };
  }

  @Get("receipts/:orderId")
  @RequirePermissions("payments:read")
  async getReceipt(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const receipt = await this.paymentsService.getReceipt(user.tid, orderId);
    return { success: true, data: receipt };
  }
}

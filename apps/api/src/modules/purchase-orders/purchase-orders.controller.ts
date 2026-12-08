import { Controller, Get, Post, Param, Body, UseGuards } from "@nestjs/common";
import { PurchaseOrdersService } from "./purchase-orders.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import {
  CreatePurchaseOrderSchema,
  ReceivePurchaseOrderSchema,
} from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("purchase-orders")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PurchaseOrdersController {
  constructor(private readonly poService: PurchaseOrdersService) {}

  @Get()
  @RequirePermissions("purchases:read")
  async list(@CurrentUser() user: JwtPayload) {
    const orders = await this.poService.list(user.tid);
    return { success: true, data: orders };
  }

  @Post()
  @RequirePermissions("purchases:write")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreatePurchaseOrderSchema.parse(body);
    const po = await this.poService.create(user.tid, user.sub, dto);
    return { success: true, data: po };
  }

  @Post(":id/receive")
  @RequirePermissions("purchases:write")
  async receive(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = ReceivePurchaseOrderSchema.parse(body);
    const po = await this.poService.receive(user.tid, user.sub, id, dto);
    return { success: true, data: po };
  }
}

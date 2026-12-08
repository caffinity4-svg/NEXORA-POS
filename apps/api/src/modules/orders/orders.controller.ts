import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
} from "@nestjs/common";
import { OrderStatus, OrderItemStatus } from "@prisma/client";
import { OrdersService } from "./orders.service";
import { JwtAuthGuard } from "../../guards/jwt-auth.guard";
import { PermissionsGuard } from "../../guards/permissions.guard";
import { RequirePermissions } from "../../decorators/permissions.decorator";
import { CurrentUser } from "../../decorators/current-user.decorator";
import {
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  VoidOrderSchema,
} from "@nexora/validators";
import type { JwtPayload } from "@nexora/shared";

@Controller("orders")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @RequirePermissions("orders:read")
  async list(
    @CurrentUser() user: JwtPayload,
    @Query("status") status?: OrderStatus,
    @Query("branchId") branchId?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string
  ) {
    const result = await this.ordersService.list(user.tid, {
      status,
      branchId,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    return { success: true, data: result.items, meta: result.meta };
  }

  @Get("kitchen")
  @RequirePermissions("kitchen:view")
  async getKitchenQueue(
    @CurrentUser() user: JwtPayload,
    @Query("branchId") branchId?: string
  ) {
    const queue = await this.ordersService.getKitchenQueue(user.tid, branchId);
    return { success: true, data: queue };
  }

  @Patch("items/:itemId/status")
  @RequirePermissions("kitchen:bump")
  async bumpItem(
    @CurrentUser() user: JwtPayload,
    @Param("itemId") itemId: string,
    @Body() body: { status: OrderItemStatus }
  ) {
    const updated = await this.ordersService.bumpOrderItem(user.tid, itemId, body.status);
    return { success: true, data: updated };
  }

  @Get(":id")
  @RequirePermissions("orders:read")
  async findOne(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const order = await this.ordersService.findOne(user.tid, id);
    return { success: true, data: order };
  }

  @Post()
  @RequirePermissions("orders:create")
  async create(@CurrentUser() user: JwtPayload, @Body() body: unknown) {
    const dto = CreateOrderSchema.parse(body);
    const order = await this.ordersService.create(user.tid, user.sub, dto);
    return { success: true, data: order };
  }

  @Patch(":id/status")
  @RequirePermissions("orders:create")
  async updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = UpdateOrderStatusSchema.parse(body);
    const updated = await this.ordersService.updateStatus(
      user.tid,
      user.sub,
      id,
      dto.status as OrderStatus
    );
    return { success: true, data: updated };
  }

  @Post(":id/void")
  @RequirePermissions("orders:void")
  async voidOrder(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: unknown
  ) {
    const dto = VoidOrderSchema.parse(body);
    const voided = await this.ordersService.voidOrder(user.tid, user.sub, id, dto.reason);
    return { success: true, data: voided };
  }
}

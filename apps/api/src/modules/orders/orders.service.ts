import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { Prisma, OrderStatus, OrderType, OrderItemStatus } from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateOrderDto } from "@nexora/validators";

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    query: { status?: OrderStatus; branchId?: string; page?: number; limit?: number }
  ) {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 30)));
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      tenantId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.branchId ? { branchId: query.branchId } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true, namebn: true } },
              modifiers: true,
            },
          },
          payments: { select: { id: true, method: true, amount: true, status: true } },
          customer: { select: { id: true, name: true, phone: true } },
          table: { select: { id: true, number: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(tenantId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, tenantId },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, namebn: true, sku: true } },
            variant: { select: { id: true, name: true } },
            modifiers: true,
          },
        },
        payments: { include: { splits: true } },
        refunds: true,
        receipt: true,
        customer: true,
        table: true,
        branch: { select: { id: true, name: true, address: true, phone: true } },
      },
    });
    if (!order) throw new NotFoundException("Order not found");
    return order;
  }

  async create(tenantId: string, userId: string, dto: CreateOrderDto) {
    // Idempotency check — return existing order if already processed
    const existing = await this.prisma.order.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
      include: { items: true, payments: true },
    });
    if (existing) {
      if (existing.tenantId !== tenantId) {
        throw new BadRequestException("Invalid idempotency key");
      }
      return existing;
    }

    // Verify branch belongs to tenant
    const branch = await this.prisma.branch.findFirst({
      where: { id: dto.branchId, tenantId, deletedAt: null },
    });
    if (!branch) throw new BadRequestException("Invalid branch");

    // Fetch all products from DB to compute authoritative prices
    const productIds = [...new Set(dto.items.map((i) => i.productId))];
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, tenantId, deletedAt: null },
      include: { variants: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let subtotal = new Decimal(0);
    let taxAmount = new Decimal(0);

    const preparedItems: Array<{
      productId: string;
      variantId?: string;
      quantity: Decimal;
      unitPrice: Decimal;
      taxAmount: Decimal;
      total: Decimal;
      notes?: string;
      modifiers: Array<{ groupId: string; optionId: string; name: string; price: Decimal }>;
    }> = [];

    for (const item of dto.items) {
      const prod = productMap.get(item.productId);
      if (!prod) throw new BadRequestException(`Product not found: ${item.productId}`);

      let basePrice = new Decimal(prod.basePrice.toString());
      if (item.variantId) {
        const variant = prod.variants.find((v) => v.id === item.variantId);
        if (!variant) throw new BadRequestException(`Variant not found: ${item.variantId}`);
        basePrice = new Decimal(variant.price.toString());
      }

      const qty = new Decimal(item.quantity);
      const lineTotal = basePrice.times(qty);
      const taxRate = new Decimal(prod.taxRate.toString());
      const lineTax = lineTotal.times(taxRate).div(100);

      subtotal = subtotal.plus(lineTotal);
      taxAmount = taxAmount.plus(lineTax);

      preparedItems.push({
        productId: prod.id,
        variantId: item.variantId,
        quantity: qty,
        unitPrice: basePrice,
        taxAmount: lineTax,
        total: lineTotal,
        notes: item.notes,
        modifiers: [],
      });
    }

    let discountAmount = new Decimal(0);
    const discVal = new Decimal(dto.discountValue || "0");
    if (discVal.gt(0) && subtotal.gt(0)) {
      if (dto.discountType === "PERCENT") {
        discountAmount = subtotal.times(Decimal.min(discVal, new Decimal(100))).div(100);
      } else {
        discountAmount = Decimal.min(discVal, subtotal);
      }
    }

    const total = Decimal.max(new Decimal(0), subtotal.minus(discountAmount)).plus(taxAmount);
    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `ORD-${datePrefix}-${randomSuffix}`;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const order = await tx.order.create({
        data: {
          tenantId,
          branchId: dto.branchId,
          orderNumber,
          type: dto.type as OrderType,
          status: OrderStatus.CONFIRMED,
          tableId: dto.tableId,
          customerId: dto.customerId,
          cashSessionId: dto.sessionId,
          assignedTo: userId,
          partySize: dto.partySize,
          subtotal: subtotal.toFixed(2),
          discountAmount: discountAmount.toFixed(2),
          discountType: dto.discountType,
          taxAmount: taxAmount.toFixed(2),
          total: total.toFixed(2),
          notes: dto.notes,
          idempotencyKey: dto.idempotencyKey,
          createdBy: userId,
          items: {
            create: preparedItems.map((pi) => ({
              productId: pi.productId,
              variantId: pi.variantId,
              quantity: pi.quantity.toFixed(3),
              unitPrice: pi.unitPrice.toFixed(4),
              taxAmount: pi.taxAmount.toFixed(4),
              total: pi.total.toFixed(4),
              notes: pi.notes,
            })),
          },
        },
        include: { items: true },
      });

      if (dto.tableId) {
        await tx.table.updateMany({
          where: { id: dto.tableId, tenantId },
          data: { status: "OCCUPIED" },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "ORDER_CREATED",
          resource: "Order",
          resourceId: order.id,
          newValue: { orderNumber, total: total.toFixed(2) } as Prisma.InputJsonValue,
        },
      });

      return order;
    });
  }

  async updateStatus(tenantId: string, userId: string, id: string, status: OrderStatus) {
    const order = await this.findOne(tenantId, id);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.order.update({
        where: { id },
        data: {
          status,
          servedAt: status === OrderStatus.SERVED ? new Date() : order.servedAt,
          closedAt: status === OrderStatus.CLOSED ? new Date() : order.closedAt,
        },
      });

      if ((status === OrderStatus.CLOSED || status === OrderStatus.VOIDED) && order.tableId) {
        await tx.table.updateMany({
          where: { id: order.tableId, tenantId },
          data: { status: "AVAILABLE" },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "ORDER_STATUS_UPDATED",
          resource: "Order",
          resourceId: id,
          oldValue: { status: order.status } as Prisma.InputJsonValue,
          newValue: { status } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async voidOrder(tenantId: string, userId: string, id: string, reason: string) {
    const order = await this.findOne(tenantId, id);
    if (order.status === OrderStatus.VOIDED) {
      throw new BadRequestException("Order is already voided");
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const voided = await tx.order.update({
        where: { id },
        data: {
          status: OrderStatus.VOIDED,
          notes: order.notes ? `${order.notes} | VOID: ${reason}` : `VOID: ${reason}`,
        },
      });

      if (order.tableId) {
        await tx.table.updateMany({
          where: { id: order.tableId, tenantId },
          data: { status: "AVAILABLE" },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "ORDER_VOIDED",
          resource: "Order",
          resourceId: id,
          newValue: { reason } as Prisma.InputJsonValue,
        },
      });

      return voided;
    });
  }

  async getKitchenQueue(tenantId: string, branchId?: string) {
    return this.prisma.order.findMany({
      where: {
        tenantId,
        status: { in: [OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY] },
        ...(branchId ? { branchId } : {}),
      },
      include: {
        table: { select: { id: true, number: true } },
        items: {
          where: { status: { not: OrderItemStatus.VOIDED } },
          include: {
            product: { select: { id: true, name: true, namebn: true } },
            modifiers: true,
          },
          orderBy: { courseNumber: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  async bumpOrderItem(tenantId: string, itemId: string, status: OrderItemStatus) {
    const item = await this.prisma.orderItem.findFirst({
      where: { id: itemId, order: { tenantId } },
      include: { order: true },
    });
    if (!item) throw new NotFoundException("Order item not found");

    return this.prisma.orderItem.update({
      where: { id: itemId },
      data: {
        status,
        preparedAt: status === OrderItemStatus.READY ? new Date() : item.preparedAt,
      },
    });
  }
}

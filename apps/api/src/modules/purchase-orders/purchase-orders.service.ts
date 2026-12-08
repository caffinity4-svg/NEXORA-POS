import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { Prisma, PurchaseOrderStatus, StockMovementType } from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";
import {
  CreatePurchaseOrderDto,
  ReceivePurchaseOrderDto,
} from "@nexora/validators";

@Injectable()
export class PurchaseOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    return this.prisma.purchaseOrder.findMany({
      where: { tenantId },
      include: {
        supplier: { select: { id: true, name: true } },
        items: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  async create(tenantId: string, userId: string, dto: CreatePurchaseOrderDto) {
    const [branch, supplier] = await Promise.all([
      this.prisma.branch.findFirst({ where: { id: dto.branchId, tenantId, deletedAt: null } }),
      this.prisma.supplier.findFirst({ where: { id: dto.supplierId, tenantId, deletedAt: null } }),
    ]);
    if (!branch) throw new BadRequestException("Invalid branch");
    if (!supplier) throw new BadRequestException("Invalid supplier");

    let subtotal = new Decimal(0);
    let taxTotal = new Decimal(0);

    const preparedItems = dto.items.map((item) => {
      const qty = new Decimal(item.quantity);
      const cost = new Decimal(item.unitCost);
      const taxRate = new Decimal(item.taxRate || "0");
      const lineTotal = qty.times(cost);
      const lineTax = lineTotal.times(taxRate).div(100);
      subtotal = subtotal.plus(lineTotal);
      taxTotal = taxTotal.plus(lineTax);

      return {
        productId: item.productId,
        variantId: item.variantId,
        quantity: qty.toFixed(4),
        unitCost: cost.toFixed(4),
        taxRate: taxRate.toFixed(4),
        taxAmount: lineTax.toFixed(4),
        totalCost: lineTotal.toFixed(4),
        batchNumber: item.batchNumber,
        expiryDate: item.expiryDate ? new Date(item.expiryDate) : undefined,
      };
    });

    const shipping = new Decimal(dto.shippingCost || "0");
    const totalAmount = subtotal.plus(taxTotal).plus(shipping);
    const orderNumber = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const po = await tx.purchaseOrder.create({
        data: {
          tenantId,
          branchId: dto.branchId,
          supplierId: dto.supplierId,
          orderNumber,
          status: PurchaseOrderStatus.ORDERED,
          expectedDate: dto.expectedDate ? new Date(dto.expectedDate) : undefined,
          subtotal: subtotal.toFixed(2),
          taxAmount: taxTotal.toFixed(2),
          shippingCost: shipping.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          notes: dto.notes,
          createdBy: userId,
          items: { create: preparedItems },
        },
        include: { supplier: true, items: true },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "PURCHASE_ORDER_CREATED",
          resource: "PurchaseOrder",
          resourceId: po.id,
          newValue: { orderNumber, totalAmount: totalAmount.toFixed(2) } as Prisma.InputJsonValue,
        },
      });

      return po;
    });
  }

  async receive(
    tenantId: string,
    userId: string,
    poId: string,
    dto: ReceivePurchaseOrderDto
  ) {
    const po = await this.prisma.purchaseOrder.findFirst({
      where: { id: poId, tenantId },
      include: { items: true },
    });
    if (!po) throw new NotFoundException("Purchase order not found");
    if (po.status === PurchaseOrderStatus.RECEIVED) {
      return po;
    }

    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: dto.warehouseId, tenantId },
    });
    if (!warehouse) throw new BadRequestException("Invalid warehouse");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      for (const item of po.items) {
        const movKey = `po-receive-${dto.idempotencyKey}-${item.id}`;
        const existingMov = await tx.stockMovement.findUnique({
          where: { idempotencyKey: movKey },
        });
        if (existingMov) continue;

        const qty = new Decimal(item.quantity.toString());
        const stock = await tx.stockItem.findFirst({
          where: {
            tenantId,
            warehouseId: dto.warehouseId,
            productId: item.productId,
            variantId: item.variantId ?? null,
            batchNumber: item.batchNumber ?? null,
          },
        });

        if (stock) {
          await tx.stockItem.update({
            where: { id: stock.id },
            data: {
              quantity: new Decimal(stock.quantity.toString()).plus(qty).toFixed(4),
              costPrice: item.unitCost,
            },
          });
        } else {
          await tx.stockItem.create({
            data: {
              tenantId,
              warehouseId: dto.warehouseId,
              productId: item.productId,
              variantId: item.variantId,
              batchNumber: item.batchNumber,
              expiryDate: item.expiryDate,
              quantity: qty.toFixed(4),
              costPrice: item.unitCost,
            },
          });
        }

        await tx.stockMovement.create({
          data: {
            tenantId,
            warehouseId: dto.warehouseId,
            productId: item.productId,
            variantId: item.variantId,
            type: StockMovementType.PURCHASE_IN,
            quantity: qty.toFixed(4),
            costPrice: item.unitCost,
            referenceType: "PurchaseOrder",
            referenceId: po.id,
            batchNumber: item.batchNumber,
            expiryDate: item.expiryDate,
            notes: dto.notes ?? `Received from ${po.orderNumber}`,
            idempotencyKey: movKey,
            createdBy: userId,
          },
        });

        await tx.purchaseOrderItem.update({
          where: { id: item.id },
          data: { receivedQty: qty.toFixed(4) },
        });
      }

      await tx.purchaseReceipt.create({
        data: {
          purchaseOrderId: po.id,
          tenantId,
          warehouseId: dto.warehouseId,
          receivedBy: userId,
          notes: dto.notes,
        },
      });

      const updated = await tx.purchaseOrder.update({
        where: { id: po.id },
        data: {
          status: PurchaseOrderStatus.RECEIVED,
          receivedDate: new Date(),
        },
        include: { supplier: true, items: true },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "PURCHASE_ORDER_RECEIVED",
          resource: "PurchaseOrder",
          resourceId: po.id,
        },
      });

      return updated;
    });
  }
}

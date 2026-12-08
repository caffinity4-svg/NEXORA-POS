import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { Prisma, StockMovementType } from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";
import {
  CreateWarehouseDto,
  StockAdjustmentDto,
  StockTransferDto,
  CreateIngredientDto,
  CreateRecipeDto,
} from "@nexora/validators";

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async listWarehouses(tenantId: string) {
    return this.prisma.warehouse.findMany({
      where: { tenantId, isActive: true },
      include: { branch: { select: { id: true, name: true } } },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });
  }

  async createWarehouse(tenantId: string, userId: string, dto: CreateWarehouseDto) {
    const branch = await this.prisma.branch.findFirst({
      where: { id: dto.branchId, tenantId, deletedAt: null },
    });
    if (!branch) throw new BadRequestException("Invalid branch");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (dto.isDefault) {
        await tx.warehouse.updateMany({
          where: { tenantId, branchId: dto.branchId, isDefault: true },
          data: { isDefault: false },
        });
      }
      const warehouse = await tx.warehouse.create({
        data: { ...dto, tenantId },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "WAREHOUSE_CREATED",
          resource: "Warehouse",
          resourceId: warehouse.id,
        },
      });
      return warehouse;
    });
  }

  async listStock(tenantId: string, warehouseId?: string) {
    return this.prisma.stockItem.findMany({
      where: {
        tenantId,
        ...(warehouseId ? { warehouseId } : {}),
      },
      include: {
        warehouse: { select: { id: true, name: true } },
        product: { select: { id: true, name: true, namebn: true, sku: true, unit: true } },
        variant: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
  }

  async listMovements(tenantId: string, productId?: string, warehouseId?: string) {
    return this.prisma.stockMovement.findMany({
      where: {
        tenantId,
        ...(productId ? { productId } : {}),
        ...(warehouseId ? { warehouseId } : {}),
      },
      include: {
        warehouse: { select: { id: true, name: true } },
        product: { select: { id: true, name: true, sku: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  async adjustStock(tenantId: string, userId: string, dto: StockAdjustmentDto) {
    // Idempotency check
    const existing = await this.prisma.stockMovement.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      if (existing.tenantId !== tenantId) {
        throw new BadRequestException("Invalid idempotency key");
      }
      return existing;
    }

    const [warehouse, product] = await Promise.all([
      this.prisma.warehouse.findFirst({ where: { id: dto.warehouseId, tenantId } }),
      this.prisma.product.findFirst({ where: { id: dto.productId, tenantId, deletedAt: null } }),
    ]);
    if (!warehouse) throw new NotFoundException("Warehouse not found");
    if (!product) throw new NotFoundException("Product not found");

    const qty = new Decimal(dto.quantity);
    if (qty.lte(0)) throw new BadRequestException("Quantity must be positive");

    const isAddition =
      dto.type === "ADJUSTMENT_IN" || dto.type === "OPENING_STOCK";
    const signedDelta = isAddition ? qty : qty.negated();

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const existingStock = await tx.stockItem.findFirst({
        where: {
          tenantId,
          warehouseId: dto.warehouseId,
          productId: dto.productId,
          variantId: dto.variantId ?? null,
          batchNumber: dto.batchNumber ?? null,
        },
      });

      const currentQty = existingStock
        ? new Decimal(existingStock.quantity.toString())
        : new Decimal(0);
      const nextQty = currentQty.plus(signedDelta);
      if (nextQty.lt(0)) {
        throw new BadRequestException("Insufficient stock for adjustment");
      }

      if (existingStock) {
        await tx.stockItem.update({
          where: { id: existingStock.id },
          data: {
            quantity: nextQty.toFixed(4),
            costPrice: dto.costPrice ?? existingStock.costPrice,
          },
        });
      } else {
        await tx.stockItem.create({
          data: {
            tenantId,
            warehouseId: dto.warehouseId,
            productId: dto.productId,
            variantId: dto.variantId,
            batchNumber: dto.batchNumber,
            expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : undefined,
            quantity: nextQty.toFixed(4),
            costPrice: dto.costPrice ?? product.costPrice,
          },
        });
      }

      const movement = await tx.stockMovement.create({
        data: {
          tenantId,
          warehouseId: dto.warehouseId,
          productId: dto.productId,
          variantId: dto.variantId,
          type: dto.type as StockMovementType,
          quantity: qty.toFixed(4),
          costPrice: dto.costPrice ?? product.costPrice,
          referenceType: "Adjustment",
          batchNumber: dto.batchNumber,
          expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : undefined,
          notes: dto.notes,
          idempotencyKey: dto.idempotencyKey,
          createdBy: userId,
        },
      });

      return movement;
    });
  }

  async transferStock(tenantId: string, userId: string, dto: StockTransferDto) {
    if (dto.fromWarehouseId === dto.toWarehouseId) {
      throw new BadRequestException("Source and destination warehouses must differ");
    }

    const outKey = `${dto.idempotencyKey}-out`;
    const inKey = `${dto.idempotencyKey}-in`;
    const existing = await this.prisma.stockMovement.findUnique({
      where: { idempotencyKey: outKey },
    });
    if (existing) return existing;

    const qty = new Decimal(dto.quantity);
    if (qty.lte(0)) throw new BadRequestException("Quantity must be positive");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const source = await tx.stockItem.findFirst({
        where: {
          tenantId,
          warehouseId: dto.fromWarehouseId,
          productId: dto.productId,
          variantId: dto.variantId ?? null,
        },
      });
      if (!source || new Decimal(source.quantity.toString()).lt(qty)) {
        throw new BadRequestException("Insufficient stock in source warehouse");
      }

      await tx.stockItem.update({
        where: { id: source.id },
        data: {
          quantity: new Decimal(source.quantity.toString()).minus(qty).toFixed(4),
        },
      });

      const dest = await tx.stockItem.findFirst({
        where: {
          tenantId,
          warehouseId: dto.toWarehouseId,
          productId: dto.productId,
          variantId: dto.variantId ?? null,
        },
      });
      if (dest) {
        await tx.stockItem.update({
          where: { id: dest.id },
          data: {
            quantity: new Decimal(dest.quantity.toString()).plus(qty).toFixed(4),
          },
        });
      } else {
        await tx.stockItem.create({
          data: {
            tenantId,
            warehouseId: dto.toWarehouseId,
            productId: dto.productId,
            variantId: dto.variantId,
            quantity: qty.toFixed(4),
            costPrice: source.costPrice,
          },
        });
      }

      const [outMov] = await Promise.all([
        tx.stockMovement.create({
          data: {
            tenantId,
            warehouseId: dto.fromWarehouseId,
            productId: dto.productId,
            variantId: dto.variantId,
            type: StockMovementType.TRANSFER_OUT,
            quantity: qty.toFixed(4),
            costPrice: source.costPrice,
            referenceType: "Transfer",
            notes: dto.notes,
            idempotencyKey: outKey,
            createdBy: userId,
          },
        }),
        tx.stockMovement.create({
          data: {
            tenantId,
            warehouseId: dto.toWarehouseId,
            productId: dto.productId,
            variantId: dto.variantId,
            type: StockMovementType.TRANSFER_IN,
            quantity: qty.toFixed(4),
            costPrice: source.costPrice,
            referenceType: "Transfer",
            notes: dto.notes,
            idempotencyKey: inKey,
            createdBy: userId,
          },
        }),
      ]);

      return outMov;
    });
  }

  // ---- Ingredients & Recipes ----

  async listIngredients(tenantId: string) {
    return this.prisma.ingredient.findMany({
      where: { tenantId, isActive: true },
      orderBy: { name: "asc" },
    });
  }

  async createIngredient(tenantId: string, dto: CreateIngredientDto) {
    return this.prisma.ingredient.create({
      data: { ...dto, tenantId },
    });
  }

  async listRecipes(tenantId: string) {
    return this.prisma.recipe.findMany({
      where: { tenantId, isActive: true },
      include: {
        product: { select: { id: true, name: true, sku: true } },
        ingredients: {
          include: {
            ingredient: { select: { id: true, name: true, unit: true, costPerUnit: true } },
            product: { select: { id: true, name: true, unit: true, costPrice: true } },
          },
        },
      },
      orderBy: { name: "asc" },
    });
  }

  async createRecipe(tenantId: string, dto: CreateRecipeDto) {
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, tenantId, deletedAt: null },
    });
    if (!product) throw new NotFoundException("Product not found");

    return this.prisma.recipe.create({
      data: {
        tenantId,
        productId: dto.productId,
        variantId: dto.variantId,
        name: dto.name,
        yield: dto.yield,
        unit: dto.unit,
        notes: dto.notes,
        ingredients: {
          create: dto.ingredients.map((ing) => ({
            ingredientId: ing.ingredientId,
            productId: ing.productId,
            quantity: ing.quantity,
            unit: ing.unit,
            wastePercent: ing.wastePercent,
          })),
        },
      },
      include: { ingredients: true },
    });
  }

  /**
   * Idempotent recipe-aware stock deduction for a confirmed/closed order.
   * Uses orderId + productId in idempotencyKey so retries never duplicate deductions.
   */
  async deductForOrder(
    tenantId: string,
    userId: string,
    orderId: string,
    warehouseId: string
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId },
      include: { items: { include: { product: true } } },
    });
    if (!order) throw new NotFoundException("Order not found");

    const deductions: Array<{ productId: string; qty: Decimal; key: string }> = [];

    for (const item of order.items) {
      const itemQty = new Decimal(item.quantity.toString());
      const recipe = await this.prisma.recipe.findFirst({
        where: { tenantId, productId: item.productId, isActive: true },
        include: { ingredients: true },
      });

      if (recipe && recipe.ingredients.length > 0) {
        const yieldQty = new Decimal(recipe.yield.toString() || "1");
        for (const ri of recipe.ingredients) {
          if (!ri.productId) continue;
          const wasteFactor = new Decimal(1).plus(
            new Decimal(ri.wastePercent.toString()).div(100)
          );
          const deductQty = new Decimal(ri.quantity.toString())
            .div(yieldQty)
            .times(itemQty)
            .times(wasteFactor);
          deductions.push({
            productId: ri.productId,
            qty: deductQty,
            key: `order-${orderId}-recipe-${ri.id}`,
          });
        }
      } else if (item.product.trackInventory) {
        deductions.push({
          productId: item.productId,
          qty: itemQty,
          key: `order-${orderId}-item-${item.id}`,
        });
      }
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const createdMovements = [];
      for (const d of deductions) {
        const exists = await tx.stockMovement.findUnique({
          where: { idempotencyKey: d.key },
        });
        if (exists) continue;

        const stock = await tx.stockItem.findFirst({
          where: { tenantId, warehouseId, productId: d.productId },
        });
        if (stock) {
          const nextQty = Decimal.max(
            new Decimal(0),
            new Decimal(stock.quantity.toString()).minus(d.qty)
          );
          await tx.stockItem.update({
            where: { id: stock.id },
            data: { quantity: nextQty.toFixed(4) },
          });
        }

        const mov = await tx.stockMovement.create({
          data: {
            tenantId,
            warehouseId,
            productId: d.productId,
            type: StockMovementType.SALE_OUT,
            quantity: d.qty.toFixed(4),
            referenceType: "Order",
            referenceId: orderId,
            idempotencyKey: d.key,
            createdBy: userId,
          },
        });
        createdMovements.push(mov);
      }
      return createdMovements;
    });
  }
}

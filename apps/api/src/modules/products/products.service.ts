import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateProductDto } from "@nexora/validators";

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    query: { search?: string; categoryId?: string; page?: number; limit?: number }
  ) {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 50)));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      tenantId,
      deletedAt: null,
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { namebn: { contains: query.search, mode: "insensitive" } },
              { sku: { contains: query.search, mode: "insensitive" } },
              { barcode: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, namebn: true, color: true } },
          variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        },
        orderBy: [{ isFavorite: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
        skip,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(tenantId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        category: true,
        variants: true,
        barcodes: true,
        modifiers: { include: { group: { include: { options: true } } } },
      },
    });
    if (!product) throw new NotFoundException("Product not found");
    return product;
  }

  async findByBarcode(tenantId: string, code: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        tenantId,
        deletedAt: null,
        isActive: true,
        OR: [{ barcode: code }, { sku: code }, { barcodes: { some: { barcode: code } } }],
      },
      include: {
        category: { select: { id: true, name: true } },
        variants: { where: { isActive: true } },
      },
    });
    if (!product) throw new NotFoundException(`No product found for barcode: ${code}`);
    return product;
  }

  async create(tenantId: string, userId: string, dto: CreateProductDto) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscription: { include: { plan: true } },
        _count: { select: { products: { where: { deletedAt: null } } } },
      },
    });
    if (!tenant) throw new NotFoundException("Tenant not found");

    const maxProducts = tenant.subscription?.plan?.maxProducts ?? 500;
    if (tenant._count.products >= maxProducts) {
      throw new ForbiddenException(
        `Plan limit reached (${maxProducts} products max). Upgrade your subscription.`
      );
    }

    if (dto.sku) {
      const existingSku = await this.prisma.product.findUnique({
        where: { tenantId_sku: { tenantId, sku: dto.sku } },
      });
      if (existingSku) throw new ConflictException("SKU already exists");
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const product = await tx.product.create({
        data: {
          ...dto,
          tenantId,
          createdBy: userId,
        },
        include: {
          category: { select: { id: true, name: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "PRODUCT_CREATED",
          resource: "Product",
          resourceId: product.id,
          newValue: { name: product.name, basePrice: product.basePrice } as Prisma.InputJsonValue,
        },
      });

      return product;
    });
  }

  async update(
    tenantId: string,
    userId: string,
    id: string,
    dto: Partial<CreateProductDto>
  ) {
    await this.findOne(tenantId, id);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.product.update({
        where: { id },
        data: dto,
        include: {
          category: { select: { id: true, name: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "PRODUCT_UPDATED",
          resource: "Product",
          resourceId: id,
          newValue: dto as unknown as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async remove(tenantId: string, userId: string, id: string) {
    await this.findOne(tenantId, id);

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.product.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "PRODUCT_DELETED",
          resource: "Product",
          resourceId: id,
        },
      });
    });

    return { deleted: true };
  }
}

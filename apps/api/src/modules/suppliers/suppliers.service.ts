import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateSupplierDto } from "@nexora/validators";

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    return this.prisma.supplier.findMany({
      where: { tenantId, deletedAt: null },
      include: { _count: { select: { purchaseOrders: true } } },
      orderBy: { name: "asc" },
    });
  }

  async create(tenantId: string, userId: string, dto: CreateSupplierDto) {
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const supplier = await tx.supplier.create({
        data: { ...dto, tenantId },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "SUPPLIER_CREATED",
          resource: "Supplier",
          resourceId: supplier.id,
        },
      });
      return supplier;
    });
  }

  async remove(tenantId: string, userId: string, id: string) {
    const existing = await this.prisma.supplier.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException("Supplier not found");

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.supplier.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "SUPPLIER_DELETED",
          resource: "Supplier",
          resourceId: id,
        },
      });
    });

    return { deleted: true };
  }
}

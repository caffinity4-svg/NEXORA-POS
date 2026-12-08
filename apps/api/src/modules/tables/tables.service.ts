import { Injectable, NotFoundException, BadRequestException, ConflictException } from "@nestjs/common";
import { Prisma, TableStatus } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class TablesService {
  constructor(private readonly prisma: PrismaService) {}

  async listAreas(tenantId: string, branchId?: string) {
    return this.prisma.diningArea.findMany({
      where: {
        tenantId,
        isActive: true,
        ...(branchId ? { branchId } : {}),
      },
      include: {
        tables: { where: { isActive: true }, orderBy: { number: "asc" } },
      },
      orderBy: { sortOrder: "asc" },
    });
  }

  async createArea(tenantId: string, dto: { branchId: string; name: string; capacity?: number }) {
    const branch = await this.prisma.branch.findFirst({
      where: { id: dto.branchId, tenantId, deletedAt: null },
    });
    if (!branch) throw new BadRequestException("Invalid branch");

    return this.prisma.diningArea.create({
      data: {
        tenantId,
        branchId: dto.branchId,
        name: dto.name,
        capacity: dto.capacity ?? 0,
      },
    });
  }

  async listTables(tenantId: string, branchId?: string) {
    return this.prisma.table.findMany({
      where: {
        tenantId,
        isActive: true,
        ...(branchId ? { branchId } : {}),
      },
      include: {
        area: { select: { id: true, name: true } },
        orders: {
          where: { status: { in: ["PENDING", "CONFIRMED", "PREPARING", "READY", "SERVED"] } },
          select: { id: true, orderNumber: true, total: true, status: true },
          take: 1,
        },
      },
      orderBy: { number: "asc" },
    });
  }

  async createTable(
    tenantId: string,
    dto: { branchId: string; areaId?: string; number: string; capacity?: number }
  ) {
    const existing = await this.prisma.table.findUnique({
      where: {
        tenantId_branchId_number: {
          tenantId,
          branchId: dto.branchId,
          number: dto.number,
        },
      },
    });
    if (existing) throw new ConflictException(`Table ${dto.number} already exists in this branch`);

    return this.prisma.table.create({
      data: {
        tenantId,
        branchId: dto.branchId,
        areaId: dto.areaId,
        number: dto.number,
        capacity: dto.capacity ?? 4,
      },
    });
  }

  async updateTableStatus(tenantId: string, userId: string, id: string, status: TableStatus) {
    const table = await this.prisma.table.findFirst({ where: { id, tenantId } });
    if (!table) throw new NotFoundException("Table not found");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.table.update({
        where: { id },
        data: { status },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "TABLE_STATUS_UPDATED",
          resource: "Table",
          resourceId: id,
          oldValue: { status: table.status } as Prisma.InputJsonValue,
          newValue: { status } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }
}

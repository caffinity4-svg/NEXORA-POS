import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateCategoryDto } from "@nexora/validators";

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    return this.prisma.category.findMany({
      where: { tenantId, isActive: true },
      include: {
        _count: { select: { products: { where: { deletedAt: null } } } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  }

  async findOne(tenantId: string, id: string) {
    const category = await this.prisma.category.findFirst({
      where: { id, tenantId },
    });
    if (!category) throw new NotFoundException("Category not found");
    return category;
  }

  async create(tenantId: string, userId: string, dto: CreateCategoryDto) {
    const existing = await this.prisma.category.findUnique({
      where: { tenantId_name: { tenantId, name: dto.name } },
    });
    if (existing) throw new ConflictException("Category with this name already exists");

    if (dto.parentId) {
      await this.findOne(tenantId, dto.parentId);
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const category = await tx.category.create({
        data: {
          ...dto,
          tenantId,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "CATEGORY_CREATED",
          resource: "Category",
          resourceId: category.id,
          newValue: { name: category.name } as Prisma.InputJsonValue,
        },
      });

      return category;
    });
  }

  async update(
    tenantId: string,
    userId: string,
    id: string,
    dto: Partial<CreateCategoryDto>
  ) {
    await this.findOne(tenantId, id);
    if (dto.parentId === id) {
      throw new BadRequestException("Category cannot be its own parent");
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.category.update({
        where: { id },
        data: dto,
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "CATEGORY_UPDATED",
          resource: "Category",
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
      await tx.category.update({
        where: { id },
        data: { isActive: false },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "CATEGORY_DELETED",
          resource: "Category",
          resourceId: id,
        },
      });
    });

    return { deleted: true };
  }
}

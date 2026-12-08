import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateBranchDto, UpdateBranchDto } from "@nexora/validators";

@Injectable()
export class BranchesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    return this.prisma.branch.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
  }

  async findOne(tenantId: string, branchId: string) {
    const branch = await this.prisma.branch.findFirst({
      where: { id: branchId, tenantId, deletedAt: null },
    });
    if (!branch) throw new NotFoundException("Branch not found");
    return branch;
  }

  async create(tenantId: string, userId: string, dto: CreateBranchDto) {
    // Check subscription plan limits
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscription: { include: { plan: true } },
        _count: { select: { branches: { where: { deletedAt: null } } } },
      },
    });
    if (!tenant) throw new NotFoundException("Tenant not found");

    const maxBranches = tenant.subscription?.plan?.maxBranches ?? 1;
    if (tenant._count.branches >= maxBranches) {
      throw new ForbiddenException(
        `Plan limit reached (${maxBranches} branch max). Upgrade your subscription to add more branches.`
      );
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (dto.isDefault) {
        await tx.branch.updateMany({
          where: { tenantId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const branch = await tx.branch.create({
        data: {
          ...dto,
          tenantId,
        },
      });

      // Automatically create a default warehouse for the new branch
      await tx.warehouse.create({
        data: {
          tenantId,
          branchId: branch.id,
          name: `${branch.name} Store`,
          type: "GENERAL",
          isDefault: true,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "BRANCH_CREATED",
          resource: "Branch",
          resourceId: branch.id,
          newValue: { name: branch.name, type: branch.type } as Prisma.InputJsonValue,
        },
      });

      return branch;
    });
  }

  async update(tenantId: string, userId: string, branchId: string, dto: UpdateBranchDto) {
    await this.findOne(tenantId, branchId);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (dto.isDefault) {
        await tx.branch.updateMany({
          where: { tenantId, isDefault: true, id: { not: branchId } },
          data: { isDefault: false },
        });
      }

      const branch = await tx.branch.update({
        where: { id: branchId },
        data: dto,
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "BRANCH_UPDATED",
          resource: "Branch",
          resourceId: branchId,
          newValue: dto as unknown as Prisma.InputJsonValue,
        },
      });

      return branch;
    });
  }

  async remove(tenantId: string, userId: string, branchId: string) {
    const branch = await this.findOne(tenantId, branchId);
    if (branch.isDefault) {
      throw new BadRequestException("Cannot delete the default branch");
    }

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.branch.update({
        where: { id: branchId },
        data: { deletedAt: new Date(), isActive: false },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "BRANCH_DELETED",
          resource: "Branch",
          resourceId: branchId,
        },
      });
    });

    return { deleted: true };
  }
}

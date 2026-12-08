import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { UpdateTenantDto } from "@nexora/validators";

@Injectable()
export class TenantsService {
  constructor(private readonly prisma: PrismaService) {}

  async getCurrentTenant(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscription: { include: { plan: true } },
        _count: {
          select: {
            branches: { where: { deletedAt: null } },
            users: { where: { deletedAt: null } },
            products: { where: { deletedAt: null } },
          },
        },
      },
    });
    if (!tenant || tenant.deletedAt) {
      throw new NotFoundException("Tenant not found");
    }
    return tenant;
  }

  async updateCurrentTenant(tenantId: string, userId: string, dto: UpdateTenantDto) {
    const existing = await this.getCurrentTenant(tenantId);

    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const tenant = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          ...dto,
          settings: dto.settings
            ? (dto.settings as Prisma.InputJsonValue)
            : undefined,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "TENANT_UPDATED",
          resource: "Tenant",
          resourceId: tenantId,
          oldValue: { name: existing.name, industryMode: existing.industryMode } as Prisma.InputJsonValue,
          newValue: dto as unknown as Prisma.InputJsonValue,
        },
      });

      return tenant;
    });

    return updated;
  }
}

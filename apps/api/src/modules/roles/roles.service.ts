import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateRoleDto, UpdateRoleDto } from "@nexora/validators";

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async listPermissions() {
    return this.prisma.permission.findMany({
      orderBy: [{ resource: "asc" }, { action: "asc" }],
    });
  }

  async list(tenantId: string) {
    return this.prisma.role.findMany({
      where: { tenantId },
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { userRoles: true } },
      },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    });
  }

  async findOne(tenantId: string, roleId: string) {
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, tenantId },
      include: { permissions: { include: { permission: true } } },
    });
    if (!role) throw new NotFoundException("Role not found");
    return role;
  }

  async create(tenantId: string, userId: string, dto: CreateRoleDto) {
    const existing = await this.prisma.role.findUnique({
      where: { tenantId_name: { tenantId, name: dto.name } },
    });
    if (existing) throw new ConflictException("Role with this name already exists");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const role = await tx.role.create({
        data: {
          tenantId,
          name: dto.name,
          description: dto.description,
          isSystem: false,
        },
      });

      await tx.rolePermission.createMany({
        data: dto.permissionIds.map((permissionId: string) => ({
          roleId: role.id,
          permissionId,
        })),
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "ROLE_CREATED",
          resource: "Role",
          resourceId: role.id,
          newValue: { name: role.name, permissionIds: dto.permissionIds } as Prisma.InputJsonValue,
        },
      });

      return this.findOne(tenantId, role.id);
    });
  }

  async update(tenantId: string, userId: string, roleId: string, dto: UpdateRoleDto) {
    const role = await this.findOne(tenantId, roleId);
    if (role.isSystem && dto.name && dto.name !== role.name) {
      throw new BadRequestException("Cannot rename a system role");
    }

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (dto.name || dto.description !== undefined) {
        await tx.role.update({
          where: { id: roleId },
          data: {
            name: dto.name,
            description: dto.description,
          },
        });
      }

      if (dto.permissionIds) {
        await tx.rolePermission.deleteMany({ where: { roleId } });
        await tx.rolePermission.createMany({
          data: dto.permissionIds.map((permissionId: string) => ({
            roleId,
            permissionId,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "ROLE_UPDATED",
          resource: "Role",
          resourceId: roleId,
          newValue: dto as unknown as Prisma.InputJsonValue,
        },
      });
    });

    return this.findOne(tenantId, roleId);
  }

  async remove(tenantId: string, userId: string, roleId: string) {
    const role = await this.findOne(tenantId, roleId);
    if (role.isSystem) {
      throw new BadRequestException("Cannot delete a system role");
    }

    const assignedCount = await this.prisma.userRole.count({ where: { roleId } });
    if (assignedCount > 0) {
      throw new BadRequestException("Cannot delete role while users are assigned to it");
    }

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.role.delete({ where: { id: roleId } });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "ROLE_DELETED",
          resource: "Role",
          resourceId: roleId,
        },
      });
    });

    return { deleted: true };
  }
}

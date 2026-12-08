import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import * as bcrypt from "bcrypt";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateUserDto, UpdateUserDto } from "@nexora/validators";

const BCRYPT_COST = 12;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        userRoles: {
          include: {
            role: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(tenantId: string, userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        userRoles: {
          include: {
            role: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  async create(tenantId: string, actorId: string, dto: CreateUserDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException("Email already registered");

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscription: { include: { plan: true } },
        _count: { select: { users: { where: { deletedAt: null } } } },
      },
    });
    if (!tenant) throw new NotFoundException("Tenant not found");

    const maxUsers = tenant.subscription?.plan?.maxUsers ?? 5;
    if (tenant._count.users >= maxUsers) {
      throw new ForbiddenException(
        `Plan limit reached (${maxUsers} users max). Upgrade your subscription to add more staff.`
      );
    }

    const role = await this.prisma.role.findFirst({
      where: { id: dto.roleId, tenantId },
    });
    if (!role) throw new BadRequestException("Invalid role for this tenant");

    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: dto.branchId, tenantId, deletedAt: null },
      });
      if (!branch) throw new BadRequestException("Invalid branch for this tenant");
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_COST);

    const created = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.create({
        data: {
          tenantId,
          name: dto.name,
          email: dto.email,
          phone: dto.phone,
          passwordHash,
          status: "ACTIVE",
        },
      });

      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: dto.roleId,
          branchId: dto.branchId ?? null,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actorId,
          action: "USER_CREATED",
          resource: "User",
          resourceId: user.id,
          newValue: { email: user.email, roleId: dto.roleId } as Prisma.InputJsonValue,
        },
      });

      return user;
    });

    return this.findOne(tenantId, created.id);
  }

  async update(tenantId: string, actorId: string, targetUserId: string, dto: UpdateUserDto) {
    await this.findOne(tenantId, targetUserId);

    if (dto.roleId) {
      const role = await this.prisma.role.findFirst({
        where: { id: dto.roleId, tenantId },
      });
      if (!role) throw new BadRequestException("Invalid role for this tenant");
    }

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: {
          name: dto.name,
          phone: dto.phone,
          status: dto.status,
        },
      });

      if (dto.roleId) {
        await tx.userRole.deleteMany({ where: { userId: targetUserId } });
        await tx.userRole.create({
          data: {
            userId: targetUserId,
            roleId: dto.roleId,
            branchId: dto.branchId ?? null,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actorId,
          action: "USER_UPDATED",
          resource: "User",
          resourceId: targetUserId,
          newValue: dto as unknown as Prisma.InputJsonValue,
        },
      });
    });

    return this.findOne(tenantId, targetUserId);
  }

  async remove(tenantId: string, actorId: string, targetUserId: string) {
    if (actorId === targetUserId) {
      throw new BadRequestException("You cannot delete your own account");
    }
    await this.findOne(tenantId, targetUserId);

    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.user.update({
        where: { id: targetUserId },
        data: { deletedAt: new Date(), status: "INACTIVE" },
      });
      await tx.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actorId,
          action: "USER_DELETED",
          resource: "User",
          resourceId: targetUserId,
        },
      });
    });

    return { deleted: true };
  }
}

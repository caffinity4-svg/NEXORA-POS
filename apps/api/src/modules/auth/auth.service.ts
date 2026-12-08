import {
  Injectable, UnauthorizedException, BadRequestException,
  ForbiddenException, Logger,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Prisma } from "@prisma/client";
import * as bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import * as crypto from "crypto";
import { PrismaService } from "../../common/database/prisma.service";
import { LoginDto, RegisterTenantDto } from "@nexora/validators";

const BCRYPT_COST = 12;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: {
        userRoles: {
          include: { role: { include: { permissions: { include: { permission: true } } } } },
        },
        tenant: true,
      },
    });

    if (!user) throw new UnauthorizedException("Invalid credentials");
    if (user.status === "LOCKED") throw new ForbiddenException("Account locked. Contact support.");
    if (user.status === "INACTIVE") throw new ForbiddenException("Account inactive.");
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException("Account temporarily locked. Try again later.");
    }
    if (!user.isSuperAdmin && user.tenant) {
      if (user.tenant.status === "SUSPENDED") {
        throw new ForbiddenException(
          "Your business software is currently suspended. Please clear your subscription payment or contact Super Admin."
        );
      }
      if (user.tenant.status === "CANCELLED" || user.tenant.deletedAt) {
        throw new ForbiddenException("Your business account has been deactivated.");
      }
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      const failCount = user.failedLoginCount + 1;
      const lockedUntil = failCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: failCount, lockedUntil },
      });
      throw new UnauthorizedException("Invalid credentials");
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    const permissions = new Set<string>();
    const roles: string[] = [];
    for (const ur of user.userRoles) {
      roles.push(ur.role.name);
      for (const rp of ur.role.permissions) {
        permissions.add(`${rp.permission.resource}:${rp.permission.action}`);
      }
    }
    if (user.isSuperAdmin) {
      roles.push("SuperAdmin");
      permissions.add("*:*");
    }

    const tokenFamily = uuidv4();
    const accessToken = this.jwt.sign({
      sub: user.id,
      tid: user.tenantId ?? "platform",
      roles,
      permissions: Array.from(permissions),
      isSuperAdmin: user.isSuperAdmin,
      sid: uuidv4(),
    });

    const refreshToken = uuidv4();
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        family: tokenFamily,
        expiresAt,
        ipAddress,
        userAgent,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId: user.tenantId ?? undefined,
        userId: user.id,
        action: "USER_LOGIN",
        ipAddress,
        userAgent,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        roles,
        permissions: Array.from(permissions),
        isSuperAdmin: user.isSuperAdmin,
        tenant: user.tenant ? {
          id: user.tenant.id,
          name: user.tenant.name,
          slug: user.tenant.slug,
          industryMode: user.tenant.industryMode,
          currency: user.tenant.currency,
          currencySymbol: user.tenant.currencySymbol,
          language: user.tenant.language,
          timezone: user.tenant.timezone,
        } : null,
      },
    };
  }

  async refresh(refreshToken: string, ipAddress?: string) {
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      if (stored) {
        await this.prisma.refreshToken.updateMany({
          where: { family: stored.family },
          data: { revokedAt: new Date() },
        });
        this.logger.warn(`Refresh token reuse detected for user ${stored.userId}`);
      }
      throw new UnauthorizedException("Invalid refresh token");
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.login({ email: stored.user.email, password: "__SKIP__" }, ipAddress);
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, userId },
        data: { revokedAt: new Date() },
      });
    }
    await this.prisma.auditLog.create({
      data: { userId, action: "USER_LOGOUT" },
    });
  }

  async registerTenant(dto: RegisterTenantDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new BadRequestException("Email already registered");

    const slug = dto.businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .substring(0, 50);

    const uniqueSlug = `${slug}-${Date.now().toString(36)}`;
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_COST);

    const result = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.businessName,
          slug: uniqueSlug,
          email: dto.email,
          phone: dto.phone,
          status: "TRIAL",
          industryMode: dto.industryMode,
        },
      });

      const owner = await tx.user.create({
        data: {
          tenantId: tenant.id,
          email: dto.email,
          name: dto.ownerName,
          phone: dto.phone,
          passwordHash,
          status: "ACTIVE",
        },
      });

      const allPerms = await tx.permission.findMany();
      const ownerRole = await tx.role.create({
        data: {
          tenantId: tenant.id,
          name: "Owner",
          isSystem: true,
          description: "Full access",
        },
      });

      await tx.rolePermission.createMany({
        data: allPerms.map((p: { id: string }) => ({ roleId: ownerRole.id, permissionId: p.id })),
      });

      await tx.userRole.create({
        data: { userId: owner.id, roleId: ownerRole.id },
      });

      await tx.branch.create({
        data: {
          tenantId: tenant.id,
          name: "Main Branch",
          type: "MAIN",
          isDefault: true,
          timezone: "Asia/Dhaka",
          currency: "BDT",
        },
      });

      await tx.auditLog.create({
        data: { tenantId: tenant.id, userId: owner.id, action: "TENANT_REGISTERED" },
      });

      return { tenant, owner };
    });

    return { message: "Registration successful. Please log in.", tenantSlug: result.tenant.slug };
  }
}
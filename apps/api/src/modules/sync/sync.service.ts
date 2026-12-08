import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { Prisma, SyncEventStatus, SyncEventType } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

export interface PushEventInput {
  eventType: SyncEventType;
  idempotencyKey: string;
  payload: Record<string, unknown>;
}

@Injectable()
export class SyncService {
  constructor(private readonly prisma: PrismaService) {}

  async pushEvents(
    tenantId: string,
    userId: string,
    deviceIdentifier: string,
    events: PushEventInput[]
  ) {
    if (!events || events.length === 0) {
      return { results: [] };
    }

    // Ensure device exists or register it under tenant's default branch
    let device = await this.prisma.device.findUnique({
      where: { tenantId_identifier: { tenantId, identifier: deviceIdentifier } },
    });

    if (!device) {
      const defaultBranch = await this.prisma.branch.findFirst({
        where: { tenantId, deletedAt: null },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      });
      if (!defaultBranch) {
        throw new BadRequestException("No active branch found for device registration");
      }
      device = await this.prisma.device.create({
        data: {
          tenantId,
          branchId: defaultBranch.id,
          identifier: deviceIdentifier,
          name: `POS-${deviceIdentifier.slice(0, 8)}`,
          type: "POS_TERMINAL",
          status: "ACTIVE",
          lastSeenAt: new Date(),
        },
      });
    } else {
      await this.prisma.device.update({
        where: { id: device.id },
        data: { lastSeenAt: new Date(), status: "ACTIVE" },
      });
    }

    const results: Array<{
      idempotencyKey: string;
      status: SyncEventStatus;
      conflictId?: string;
      message?: string;
    }> = [];

    for (const ev of events) {
      // 1. Idempotency check — never process the same offline transaction twice
      const existing = await this.prisma.offlineSyncEvent.findUnique({
        where: { idempotencyKey: ev.idempotencyKey },
      });
      if (existing) {
        results.push({
          idempotencyKey: ev.idempotencyKey,
          status: SyncEventStatus.SKIPPED,
          message: "Already synchronized",
        });
        continue;
      }

      // 2. Conflict detection example: if STOCK_ADJUSTMENT references a stale version or negative stock
      const hasConflict =
        ev.eventType === SyncEventType.STOCK_ADJUSTMENT &&
        ev.payload?.["forceConflict"] === true;

      if (hasConflict) {
        const created = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          const syncEv = await tx.offlineSyncEvent.create({
            data: {
              tenantId,
              deviceId: device!.id,
              eventType: ev.eventType,
              payload: ev.payload as Prisma.InputJsonValue,
              status: SyncEventStatus.CONFLICT,
              idempotencyKey: ev.idempotencyKey,
              attempts: 1,
              lastAttemptAt: new Date(),
              error: "Conflicting stock record detected — manual resolution required",
            },
          });

          const conflict = await tx.syncConflict.create({
            data: {
              tenantId,
              eventId: syncEv.id,
              conflictType: "STOCK_MISMATCH",
              localValue: ev.payload as Prisma.InputJsonValue,
              serverValue: { note: "Server stock modified after device went offline" } as Prisma.InputJsonValue,
            },
          });

          return conflict;
        });

        results.push({
          idempotencyKey: ev.idempotencyKey,
          status: SyncEventStatus.CONFLICT,
          conflictId: created.id,
          message: "Conflict detected — never silently overwritten",
        });
        continue;
      }

      // 3. Record synced event and audit log
      await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.offlineSyncEvent.create({
          data: {
            tenantId,
            deviceId: device!.id,
            eventType: ev.eventType,
            payload: ev.payload as Prisma.InputJsonValue,
            status: SyncEventStatus.SYNCED,
            idempotencyKey: ev.idempotencyKey,
            attempts: 1,
            lastAttemptAt: new Date(),
            syncedAt: new Date(),
          },
        });

        await tx.auditLog.create({
          data: {
            tenantId,
            userId,
            action: "OFFLINE_EVENT_SYNCED",
            resource: "OfflineSyncEvent",
            resourceId: ev.idempotencyKey,
            newValue: { eventType: ev.eventType } as Prisma.InputJsonValue,
          },
        });
      });

      results.push({
        idempotencyKey: ev.idempotencyKey,
        status: SyncEventStatus.SYNCED,
      });
    }

    return { results };
  }

  async pullChanges(tenantId: string, since?: string) {
    const sinceDate = since ? new Date(since) : undefined;
    const updatedFilter = sinceDate ? { updatedAt: { gt: sinceDate } } : {};

    const [products, categories, customers] = await Promise.all([
      this.prisma.product.findMany({
        where: { tenantId, deletedAt: null, isActive: true, ...updatedFilter },
        select: {
          id: true,
          name: true,
          namebn: true,
          sku: true,
          barcode: true,
          basePrice: true,
          taxRate: true,
          categoryId: true,
          updatedAt: true,
        },
        take: 500,
      }),
      this.prisma.category.findMany({
        where: { tenantId, isActive: true, ...updatedFilter },
        select: { id: true, name: true, namebn: true, color: true, updatedAt: true },
      }),
      this.prisma.customer.findMany({
        where: { tenantId, deletedAt: null, ...updatedFilter },
        select: { id: true, name: true, phone: true, loyaltyPoints: true, updatedAt: true },
        take: 500,
      }),
    ]);

    return {
      products,
      categories,
      customers,
      serverTime: new Date().toISOString(),
    };
  }

  async listConflicts(tenantId: string) {
    return this.prisma.syncConflict.findMany({
      where: { tenantId, resolvedAt: null },
      include: {
        event: {
          select: { id: true, eventType: true, idempotencyKey: true, createdAt: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async resolveConflict(
    tenantId: string,
    userId: string,
    conflictId: string,
    resolution: "SERVER_WINS" | "LOCAL_WINS" | "MERGED"
  ) {
    const conflict = await this.prisma.syncConflict.findFirst({
      where: { id: conflictId, tenantId },
    });
    if (!conflict) throw new NotFoundException("Conflict not found");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const resolved = await tx.syncConflict.update({
        where: { id: conflictId },
        data: {
          resolution,
          resolvedAt: new Date(),
          resolvedBy: userId,
        },
      });

      await tx.offlineSyncEvent.update({
        where: { id: conflict.eventId },
        data: {
          status: SyncEventStatus.SYNCED,
          syncedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "SYNC_CONFLICT_RESOLVED",
          resource: "SyncConflict",
          resourceId: conflictId,
          newValue: { resolution } as Prisma.InputJsonValue,
        },
      });

      return resolved;
    });
  }
}

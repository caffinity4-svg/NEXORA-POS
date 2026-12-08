import { describe, it, expect, vi, beforeEach } from "vitest";
import { SyncService } from "./sync.service";
import { SyncEventType, SyncEventStatus } from "@prisma/client";

describe("SyncService - Idempotent Sync & Conflict Detection", () => {
  let service: SyncService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      device: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      branch: {
        findFirst: vi.fn(),
      },
      offlineSyncEvent: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      syncConflict: {
        create: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
      $transaction: vi.fn((callback) => callback(mockPrisma)),
    };

    service = new SyncService(mockPrisma);
  });

  it("should return SKIPPED when an event idempotency key is already recorded", async () => {
    mockPrisma.device.findUnique.mockResolvedValueOnce({
      id: "device-1",
      tenantId: "tenant-1",
      identifier: "POS-DEV-001",
    });

    // Mock existing event
    mockPrisma.offlineSyncEvent.findUnique.mockResolvedValueOnce({
      id: "event-old-1",
      idempotencyKey: "offline-tx-1001",
      status: "COMPLETED",
    });

    const result = await service.pushEvents("tenant-1", "user-1", "POS-DEV-001", [
      {
        eventType: SyncEventType.ORDER_CREATED,
        idempotencyKey: "offline-tx-1001",
        payload: { orderNumber: "ORD-001" },
      },
    ]);

    expect(result.results).toHaveLength(1);
    expect(result.results[0].status).toBe(SyncEventStatus.SKIPPED);
    expect(result.results[0].message).toBe("Already synchronized");
    expect(mockPrisma.offlineSyncEvent.create).not.toHaveBeenCalled();
  });

  it("should flag conflict and record conflict entity when conflicting update detected", async () => {
    mockPrisma.device.findUnique.mockResolvedValueOnce({
      id: "device-1",
      tenantId: "tenant-1",
      identifier: "POS-DEV-001",
    });

    mockPrisma.offlineSyncEvent.findUnique.mockResolvedValueOnce(null);
    mockPrisma.offlineSyncEvent.create.mockResolvedValueOnce({
      id: "event-conf-1",
      idempotencyKey: "offline-tx-conf",
      status: SyncEventStatus.CONFLICT,
    });
    mockPrisma.syncConflict.create.mockResolvedValueOnce({
      id: "conflict-rec-1",
      eventId: "event-conf-1",
    });

    const result = await service.pushEvents("tenant-1", "user-1", "POS-DEV-001", [
      {
        eventType: SyncEventType.STOCK_ADJUSTMENT,
        idempotencyKey: "offline-tx-conf",
        payload: { forceConflict: true, productId: "prod-1", delta: -10 },
      },
    ]);

    expect(result.results).toHaveLength(1);
    expect(result.results[0].status).toBe(SyncEventStatus.CONFLICT);
    expect(result.results[0].conflictId).toBe("conflict-rec-1");
    expect(mockPrisma.syncConflict.create).toHaveBeenCalled();
  });
});

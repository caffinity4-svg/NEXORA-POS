import { describe, it, expect, vi, beforeEach } from "vitest";
import { OrdersService } from "./orders.service";
import Decimal from "decimal.js";

describe("OrdersService - Decimal Precision & Idempotency", () => {
  let service: OrdersService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      order: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
      },
      branch: {
        findFirst: vi.fn(),
      },
      product: {
        findMany: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
      receipt: {
        create: vi.fn(),
      },
      $transaction: vi.fn((callback) => callback(mockPrisma)),
    };

    service = new OrdersService(mockPrisma);
  });

  it("should return existing order when idempotent key is repeated (deduplication)", async () => {
    const existingOrder = {
      id: "ord-existing-123",
      tenantId: "tenant-1",
      idempotencyKey: "idem-key-abc",
      orderNumber: "ORD-20261126-001",
      total: "1250.00",
    };

    mockPrisma.order.findUnique.mockResolvedValueOnce(existingOrder);

    const result = await service.create("tenant-1", "user-1", {
      branchId: "branch-1",
      type: "DINE_IN",
      idempotencyKey: "idem-key-abc",
      items: [{ productId: "prod-1", quantity: 1 }],
    } as any);

    expect(result).toEqual(existingOrder);
    expect(mockPrisma.order.create).not.toHaveBeenCalled();
  });

  it("should calculate exact monetary totals using Decimal.js with taxes and percentage discounts", async () => {
    mockPrisma.order.findUnique.mockResolvedValueOnce(null);
    mockPrisma.branch.findFirst.mockResolvedValueOnce({ id: "branch-1", tenantId: "tenant-1" });
    
    // Product: basePrice = 250.00, taxRate = 5%
    mockPrisma.product.findMany.mockResolvedValueOnce([
      {
        id: "prod-1",
        basePrice: new Decimal("250.00"),
        taxRate: new Decimal("5.00"),
        variants: [],
      },
    ]);

    mockPrisma.order.create.mockImplementation(({ data }: any) => {
      return Promise.resolve({
        id: "new-ord-1",
        ...data,
      });
    });

    // 2 items = subtotal 500.00, 10% discount = 50.00 discount.
    // Tax = 5% of 500 = 25.00.
    // Total = (500 - 50) + 25 = 475.00.
    const created: any = await service.create("tenant-1", "user-1", {
      branchId: "branch-1",
      type: "DINE_IN",
      idempotencyKey: "new-key-1",
      discountType: "PERCENT",
      discountValue: "10",
      items: [{ productId: "prod-1", quantity: 2 }],
    } as any);

    expect(created).toBeDefined();
    expect(mockPrisma.order.create).toHaveBeenCalled();

    const createCallData = mockPrisma.order.create.mock.calls[0][0].data;
    expect(new Decimal(createCallData.subtotal).toFixed(2)).toBe("500.00");
    expect(new Decimal(createCallData.discountAmount).toFixed(2)).toBe("50.00");
    expect(new Decimal(createCallData.taxAmount).toFixed(2)).toBe("25.00");
    expect(new Decimal(createCallData.total).toFixed(2)).toBe("475.00");
  });

  it("should calculate fixed amount discount without exceeding subtotal", async () => {
    mockPrisma.order.findUnique.mockResolvedValueOnce(null);
    mockPrisma.branch.findFirst.mockResolvedValueOnce({ id: "branch-1", tenantId: "tenant-1" });
    mockPrisma.product.findMany.mockResolvedValueOnce([
      {
        id: "prod-1",
        basePrice: new Decimal("100.00"),
        taxRate: new Decimal("0.00"),
        variants: [],
      },
    ]);

    mockPrisma.order.create.mockImplementation(({ data }: any) => Promise.resolve({ id: "ord-fix", ...data }));

    // Subtotal 100, discount requested 150 (cap at 100) -> total 0
    await service.create("tenant-1", "user-1", {
      branchId: "branch-1",
      type: "TAKEAWAY",
      idempotencyKey: "new-key-fix",
      discountType: "FIXED",
      discountValue: "150",
      items: [{ productId: "prod-1", quantity: 1 }],
    } as any);

    const callData = mockPrisma.order.create.mock.calls[0][0].data;
    expect(new Decimal(callData.discountAmount).toFixed(2)).toBe("100.00");
    expect(new Decimal(callData.total).toFixed(2)).toBe("0.00");
  });
});

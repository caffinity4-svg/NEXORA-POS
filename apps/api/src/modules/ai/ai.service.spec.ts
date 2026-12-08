import { describe, it, expect, vi, beforeEach } from "vitest";
import { AiService } from "./ai.service";
import Decimal from "decimal.js";

describe("AiService - Business Advisor & Statistical Models", () => {
  let service: AiService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      aIInsight: {
        findMany: vi.fn(),
        create: vi.fn((args) => Promise.resolve({ id: "insight-1", ...args.data })),
      },
      order: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      expense: {
        findMany: vi.fn(),
      },
      stockAlert: {
        findMany: vi.fn(),
      },
      product: {
        count: vi.fn(),
      },
      customer: {
        count: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
      $transaction: vi.fn((callback) => callback(mockPrisma)),
    };

    service = new AiService(mockPrisma);
  });

  it("should generate sales forecast and expense anomaly insights accurately", async () => {
    // 10 orders of ৳500 each = ৳5000 revenue
    mockPrisma.order.findMany.mockResolvedValueOnce([
      { id: "o1", total: new Decimal("1000.00"), createdAt: new Date() },
      { id: "o2", total: new Decimal("4000.00"), createdAt: new Date() },
    ]);

    // 1 expense of ৳1200
    mockPrisma.expense.findMany.mockResolvedValueOnce([
      { id: "e1", amount: new Decimal("1200.00"), description: "Utility bill" },
    ]);

    mockPrisma.stockAlert.findMany.mockResolvedValueOnce([
      { id: "sa1", isActive: true },
    ]);

    const results = await service.generateInsights("tenant-1", "user-1", 10);

    expect(results).toBeDefined();
    expect(results.length).toBe(3);

    const salesForecast = results.find((r: any) => r.type === "SALES_FORECAST");
    expect(salesForecast).toBeDefined();
    expect(salesForecast?.summary).toContain("৳5000.00");
    // Daily average over 10 days = 500. 7-day projection = 3500.
    expect(salesForecast?.summary).toContain("৳3500.00");

    const restockAlert = results.find((r: any) => r.type === "INVENTORY_ALERT");
    expect(restockAlert).toBeDefined();
    expect(restockAlert?.summary).toContain("1 item(s) are below minimum stock threshold");
  });

  it("should answer conversational business queries using live tenant metrics", async () => {
    mockPrisma.branch = { count: vi.fn().mockResolvedValueOnce(2) };
    mockPrisma.product.count.mockResolvedValueOnce(50);
    mockPrisma.order.count.mockResolvedValueOnce(25);
    mockPrisma.order.findMany.mockResolvedValueOnce([
      { total: new Decimal("3200.00") },
    ]);

    const response = await service.askQuestion("tenant-1", "How are our sales performing today?");

    expect(response).toBeDefined();
    expect(response.answer).toContain("৳3200.00");
    expect(response.answer).toContain("25 total orders");
    expect(response.answer).toContain("2 active branch(es)");
    expect(response.model).toBe("nexora-advisor-v1");
  });
});

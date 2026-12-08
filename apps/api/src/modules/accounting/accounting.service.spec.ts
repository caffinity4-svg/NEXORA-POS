import { describe, it, expect, vi, beforeEach } from "vitest";
import { AccountingService } from "./accounting.service";
import { BadRequestException } from "@nestjs/common";
import Decimal from "decimal.js";

describe("AccountingService - Double Entry Ledger", () => {
  let service: AccountingService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      account: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      journalEntry: {
        findMany: vi.fn(),
        create: vi.fn(),
      },
      $transaction: vi.fn((callback) => callback(mockPrisma)),
      auditLog: {
        create: vi.fn(),
      },
    };

    service = new AccountingService(mockPrisma);
  });

  it("should reject journal entries where Debits != Credits", async () => {
    const unbalancedDto: any = {
      lines: [
        { accountId: "acc-1", debitAmount: "1500.00", creditAmount: "0.00" },
        { accountId: "acc-2", debitAmount: "0.00", creditAmount: "1000.00" },
      ],
      description: "Unbalanced purchase",
    };

    await expect(
      service.createAndPostJournal("tenant-1", "user-1", unbalancedDto)
    ).rejects.toThrow(BadRequestException);
  });

  it("should reject journal lines with both debit and credit amounts", async () => {
    const invalidLineDto: any = {
      lines: [
        { accountId: "acc-1", debitAmount: "500.00", creditAmount: "500.00" },
      ],
      description: "Invalid line",
    };

    await expect(
      service.createAndPostJournal("tenant-1", "user-1", invalidLineDto)
    ).rejects.toThrow("A journal line cannot have both debit and credit");
  });

  it("should reject negative amounts in journal lines", async () => {
    const negativeDto: any = {
      lines: [
        { accountId: "acc-1", debitAmount: "-500.00", creditAmount: "0.00" },
        { accountId: "acc-2", debitAmount: "0.00", creditAmount: "-500.00" },
      ],
      description: "Negative amount entry",
    };

    await expect(
      service.createAndPostJournal("tenant-1", "user-1", negativeDto)
    ).rejects.toThrow("Debit and credit amounts must be non-negative");
  });

  it("should successfully validate and post balanced journal entries", async () => {
    const balancedDto: any = {
      lines: [
        { accountId: "acc-1", debitAmount: "2500.50", creditAmount: "0.00", description: "Cash received" },
        { accountId: "acc-2", debitAmount: "0.00", creditAmount: "2500.50", description: "Sales revenue" },
      ],
      description: "Daily cash sales",
    };

    mockPrisma.account.findMany.mockResolvedValueOnce([
      { id: "acc-1", tenantId: "tenant-1", isActive: true },
      { id: "acc-2", tenantId: "tenant-1", isActive: true },
    ]);

    mockPrisma.journalEntry.create.mockResolvedValueOnce({
      id: "je-1",
      entryNumber: "JE-20261126-1001",
      status: "POSTED",
      lines: balancedDto.lines,
    });

    const result = await service.createAndPostJournal("tenant-1", "user-1", balancedDto, true);

    expect(result).toBeDefined();
    expect(mockPrisma.journalEntry.create).toHaveBeenCalled();
  });
});

import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import {
  Prisma,
  AccountType,
  NormalBalance,
  JournalEntryType,
  JournalEntryStatus,
} from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateAccountDto, CreateJournalEntryDto } from "@nexora/validators";

@Injectable()
export class AccountingService {
  constructor(private readonly prisma: PrismaService) {}

  async listAccounts(tenantId: string) {
    return this.prisma.account.findMany({
      where: { tenantId, isActive: true },
      orderBy: { code: "asc" },
    });
  }

  async createAccount(tenantId: string, userId: string, dto: CreateAccountDto) {
    const existing = await this.prisma.account.findUnique({
      where: { tenantId_code: { tenantId, code: dto.code } },
    });
    if (existing) throw new ConflictException(`Account code ${dto.code} already exists`);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const account = await tx.account.create({
        data: {
          tenantId,
          code: dto.code,
          name: dto.name,
          type: dto.type as AccountType,
          normalBalance: dto.normalBalance as NormalBalance,
          parentId: dto.parentId,
          description: dto.description,
          isSystem: false,
        },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "ACCOUNT_CREATED",
          resource: "Account",
          resourceId: account.id,
        },
      });
      return account;
    });
  }

  async listJournals(tenantId: string) {
    return this.prisma.journalEntry.findMany({
      where: { tenantId },
      include: {
        lines: {
          include: {
            account: { select: { id: true, code: true, name: true, type: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  async createAndPostJournal(
    tenantId: string,
    userId: string,
    dto: CreateJournalEntryDto,
    postImmediately = true
  ) {
    let totalDebit = new Decimal(0);
    let totalCredit = new Decimal(0);

    for (const line of dto.lines) {
      const d = new Decimal(line.debitAmount || "0");
      const c = new Decimal(line.creditAmount || "0");
      if (d.lt(0) || c.lt(0)) {
        throw new BadRequestException("Debit and credit amounts must be non-negative");
      }
      if (d.gt(0) && c.gt(0)) {
        throw new BadRequestException("A journal line cannot have both debit and credit");
      }
      if (d.eq(0) && c.eq(0)) {
        throw new BadRequestException("A journal line must have either debit or credit");
      }
      totalDebit = totalDebit.plus(d);
      totalCredit = totalCredit.plus(c);
    }

    if (!totalDebit.equals(totalCredit)) {
      throw new BadRequestException(
        `Journal entry does not balance: Debits (${totalDebit.toFixed(4)}) != Credits (${totalCredit.toFixed(4)})`
      );
    }

    // Verify all accounts belong to tenant
    const accountIds = [...new Set(dto.lines.map((l) => l.accountId))];
    const accounts = await this.prisma.account.findMany({
      where: { id: { in: accountIds }, tenantId, isActive: true },
    });
    if (accounts.length !== accountIds.length) {
      throw new BadRequestException("One or more accounts are invalid");
    }

    const entryNumber = `JE-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const entry = await tx.journalEntry.create({
        data: {
          tenantId,
          entryNumber,
          type: dto.type as JournalEntryType,
          periodId: dto.periodId,
          referenceType: dto.referenceType,
          referenceId: dto.referenceId,
          description: dto.description,
          status: postImmediately ? JournalEntryStatus.POSTED : JournalEntryStatus.DRAFT,
          postedAt: postImmediately ? new Date() : null,
          postedBy: postImmediately ? userId : null,
          createdBy: userId,
          lines: {
            create: dto.lines.map((l) => ({
              tenantId,
              accountId: l.accountId,
              description: l.description,
              debitAmount: new Decimal(l.debitAmount || "0").toFixed(4),
              creditAmount: new Decimal(l.creditAmount || "0").toFixed(4),
            })),
          },
        },
        include: {
          lines: {
            include: { account: { select: { code: true, name: true } } },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: postImmediately ? "JOURNAL_POSTED" : "JOURNAL_DRAFTED",
          resource: "JournalEntry",
          resourceId: entry.id,
          newValue: {
            entryNumber,
            total: totalDebit.toFixed(4),
          } as Prisma.InputJsonValue,
        },
      });

      return entry;
    });
  }

  /**
   * Corrections on posted journals MUST use reversal entries — never silent edits or deletes.
   */
  async reverseJournal(
    tenantId: string,
    userId: string,
    journalId: string,
    reason: string
  ) {
    const original = await this.prisma.journalEntry.findFirst({
      where: { id: journalId, tenantId },
      include: { lines: true },
    });
    if (!original) throw new NotFoundException("Journal entry not found");
    if (original.status !== JournalEntryStatus.POSTED) {
      throw new BadRequestException("Only POSTED journal entries can be reversed");
    }

    const reversalNumber = `REV-${original.entryNumber}`;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const reversal = await tx.journalEntry.create({
        data: {
          tenantId,
          branchId: original.branchId,
          periodId: original.periodId,
          entryNumber: reversalNumber,
          type: JournalEntryType.REVERSAL,
          referenceType: "JournalEntry",
          referenceId: original.id,
          description: `Reversal of ${original.entryNumber}: ${reason}`,
          status: JournalEntryStatus.POSTED,
          postedAt: new Date(),
          postedBy: userId,
          createdBy: userId,
          lines: {
            create: original.lines.map((l) => ({
              tenantId,
              accountId: l.accountId,
              description: `Reversal: ${l.description ?? ""}`,
              // Swap debit and credit
              debitAmount: l.creditAmount,
              creditAmount: l.debitAmount,
            })),
          },
        },
        include: { lines: true },
      });

      await tx.journalEntry.update({
        where: { id: original.id },
        data: {
          status: JournalEntryStatus.REVERSED,
          reversedBy: reversal.id,
          reversedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "JOURNAL_REVERSED",
          resource: "JournalEntry",
          resourceId: original.id,
          newValue: { reversalId: reversal.id, reason } as Prisma.InputJsonValue,
        },
      });

      return reversal;
    });
  }

  async getTrialBalance(tenantId: string) {
    const accounts = await this.prisma.account.findMany({
      where: { tenantId, isActive: true },
      include: {
        journalLines: {
          where: {
            journalEntry: { status: JournalEntryStatus.POSTED },
          },
          select: { debitAmount: true, creditAmount: true },
        },
      },
      orderBy: { code: "asc" },
    });

    let grandDebit = new Decimal(0);
    let grandCredit = new Decimal(0);

    const rows = accounts.map((acc) => {
      let debit = new Decimal(0);
      let credit = new Decimal(0);
      for (const l of acc.journalLines) {
        debit = debit.plus(new Decimal(l.debitAmount.toString()));
        credit = credit.plus(new Decimal(l.creditAmount.toString()));
      }
      grandDebit = grandDebit.plus(debit);
      grandCredit = grandCredit.plus(credit);

      const net =
        acc.normalBalance === NormalBalance.DEBIT
          ? debit.minus(credit)
          : credit.minus(debit);

      return {
        accountId: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        normalBalance: acc.normalBalance,
        debit: debit.toFixed(2),
        credit: credit.toFixed(2),
        balance: net.toFixed(2),
      };
    });

    return {
      rows,
      totalDebits: grandDebit.toFixed(2),
      totalCredits: grandCredit.toFixed(2),
      isBalanced: grandDebit.equals(grandCredit),
    };
  }

  /**
   * Profit & Loss Statement separating Revenue, COGS, Gross Profit, Operating Expenses, and Net Profit.
   */
  async getProfitAndLoss(tenantId: string, startDate?: string, endDate?: string) {
    const dateFilter: Prisma.DateTimeFilter | undefined =
      startDate || endDate
        ? {
            ...(startDate ? { gte: new Date(startDate) } : {}),
            ...(endDate ? { lte: new Date(endDate) } : {}),
          }
        : undefined;

    const accounts = await this.prisma.account.findMany({
      where: {
        tenantId,
        type: { in: [AccountType.REVENUE, AccountType.COGS, AccountType.EXPENSE] },
      },
      include: {
        journalLines: {
          where: {
            journalEntry: {
              status: JournalEntryStatus.POSTED,
              ...(dateFilter ? { postedAt: dateFilter } : {}),
            },
          },
          select: { debitAmount: true, creditAmount: true },
        },
      },
      orderBy: { code: "asc" },
    });

    let totalRevenue = new Decimal(0);
    let totalCogs = new Decimal(0);
    let totalOperatingExpenses = new Decimal(0);

    const breakdown: Array<{ code: string; name: string; type: string; amount: string }> = [];

    for (const acc of accounts) {
      let debit = new Decimal(0);
      let credit = new Decimal(0);
      for (const l of acc.journalLines) {
        debit = debit.plus(new Decimal(l.debitAmount.toString()));
        credit = credit.plus(new Decimal(l.creditAmount.toString()));
      }

      const amount =
        acc.type === AccountType.REVENUE ? credit.minus(debit) : debit.minus(credit);

      if (acc.type === AccountType.REVENUE) totalRevenue = totalRevenue.plus(amount);
      if (acc.type === AccountType.COGS) totalCogs = totalCogs.plus(amount);
      if (acc.type === AccountType.EXPENSE) totalOperatingExpenses = totalOperatingExpenses.plus(amount);

      if (!amount.eq(0)) {
        breakdown.push({
          code: acc.code,
          name: acc.name,
          type: acc.type,
          amount: amount.toFixed(2),
        });
      }
    }

    const grossProfit = totalRevenue.minus(totalCogs);
    const operatingProfit = grossProfit.minus(totalOperatingExpenses);
    const netProfit = operatingProfit;

    return {
      revenue: totalRevenue.toFixed(2),
      cogs: totalCogs.toFixed(2),
      grossProfit: grossProfit.toFixed(2),
      operatingExpenses: totalOperatingExpenses.toFixed(2),
      operatingProfit: operatingProfit.toFixed(2),
      netProfit: netProfit.toFixed(2),
      breakdown,
    };
  }
}

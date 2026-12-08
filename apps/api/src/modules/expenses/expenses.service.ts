import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import {
  Prisma,
  ExpenseStatus,
  PaymentMethod,
  JournalEntryType,
  JournalEntryStatus,
} from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../../common/database/prisma.service";
import { CreateExpenseDto, CreateExpenseCategoryDto } from "@nexora/validators";

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories(tenantId: string) {
    return this.prisma.expenseCategory.findMany({
      where: { tenantId, isActive: true },
      orderBy: { name: "asc" },
    });
  }

  async createCategory(tenantId: string, dto: CreateExpenseCategoryDto) {
    return this.prisma.expenseCategory.create({
      data: { ...dto, tenantId },
    });
  }

  async list(tenantId: string) {
    return this.prisma.expense.findMany({
      where: { tenantId },
      include: { category: { select: { id: true, name: true } } },
      orderBy: { date: "desc" },
      take: 100,
    });
  }

  async create(tenantId: string, userId: string, dto: CreateExpenseDto) {
    const amount = new Decimal(dto.amount);
    if (amount.lte(0)) throw new BadRequestException("Expense amount must be positive");

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const expense = await tx.expense.create({
        data: {
          tenantId,
          branchId: dto.branchId,
          categoryId: dto.categoryId,
          amount: amount.toFixed(2),
          taxAmount: new Decimal(dto.taxAmount || "0").toFixed(2),
          description: dto.description,
          date: dto.date ? new Date(dto.date) : new Date(),
          paymentMethod: dto.paymentMethod as PaymentMethod,
          referenceNo: dto.referenceNo,
          notes: dto.notes,
          status: ExpenseStatus.PENDING_APPROVAL,
          createdBy: userId,
        },
        include: { category: true },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "EXPENSE_CREATED",
          resource: "Expense",
          resourceId: expense.id,
          newValue: { amount: amount.toFixed(2), description: dto.description } as Prisma.InputJsonValue,
        },
      });

      return expense;
    });
  }

  async approveAndPost(tenantId: string, userId: string, expenseId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id: expenseId, tenantId },
      include: { category: true },
    });
    if (!expense) throw new NotFoundException("Expense not found");
    if (expense.status === ExpenseStatus.PAID || expense.status === ExpenseStatus.APPROVED) {
      return expense;
    }

    const totalAmount = new Decimal(expense.amount.toString()).plus(
      new Decimal(expense.taxAmount.toString())
    );

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Find Expense account (6001) and Cash/Bank account (1001/1002)
      const [expAccount, creditAccount] = await Promise.all([
        expense.category?.accountId
          ? tx.account.findFirst({ where: { id: expense.category.accountId, tenantId } })
          : tx.account.findUnique({ where: { tenantId_code: { tenantId, code: "6001" } } }),
        tx.account.findUnique({
          where: {
            tenantId_code: {
              tenantId,
              code: expense.paymentMethod === PaymentMethod.CASH ? "1001" : "1002",
            },
          },
        }),
      ]);

      if (expAccount && creditAccount) {
        const entryNumber = `JE-EXP-${Date.now().toString(36).toUpperCase()}`;
        await tx.journalEntry.create({
          data: {
            tenantId,
            branchId: expense.branchId,
            entryNumber,
            type: JournalEntryType.EXPENSE,
            referenceType: "Expense",
            referenceId: expense.id,
            description: `Expense: ${expense.description}`,
            status: JournalEntryStatus.POSTED,
            postedAt: new Date(),
            postedBy: userId,
            createdBy: userId,
            lines: {
              create: [
                {
                  tenantId,
                  accountId: expAccount.id,
                  description: expense.description,
                  debitAmount: totalAmount.toFixed(4),
                  creditAmount: "0.0000",
                },
                {
                  tenantId,
                  accountId: creditAccount.id,
                  description: `Paid via ${expense.paymentMethod}`,
                  debitAmount: "0.0000",
                  creditAmount: totalAmount.toFixed(4),
                },
              ],
            },
          },
        });
      }

      const updated = await tx.expense.update({
        where: { id: expenseId },
        data: {
          status: ExpenseStatus.PAID,
          approvedBy: userId,
          approvedAt: new Date(),
          paidAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: "EXPENSE_APPROVED",
          resource: "Expense",
          resourceId: expenseId,
        },
      });

      return updated;
    });
  }
}

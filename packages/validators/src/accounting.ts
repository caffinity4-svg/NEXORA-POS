import { z } from "zod";
import { DecimalStringSchema } from "./products";

export const JournalLineSchema = z.object({
  accountId: z.string().uuid(),
  description: z.string().max(500).optional(),
  debitAmount: DecimalStringSchema.default("0"),
  creditAmount: DecimalStringSchema.default("0"),
});

export const CreateJournalEntrySchema = z.object({
  description: z.string().min(1).max(500),
  type: z.enum(["MANUAL", "EXPENSE", "ADJUSTMENT", "OPENING_BALANCE"]),
  periodId: z.string().uuid().optional(),
  referenceType: z.string().max(50).optional(),
  referenceId: z.string().uuid().optional(),
  lines: z.array(JournalLineSchema).min(2, "Journal entry must have at least 2 lines"),
}).refine(
  (data) => {
    const totalDebit = data.lines.reduce((sum, l) => sum + parseFloat(l.debitAmount), 0);
    const totalCredit = data.lines.reduce((sum, l) => sum + parseFloat(l.creditAmount), 0);
    return Math.abs(totalDebit - totalCredit) < 0.0001;
  },
  { message: "Journal entry must balance: total debits must equal total credits" }
);
export type CreateJournalEntryDto = z.infer<typeof CreateJournalEntrySchema>;

export const CreateAccountSchema = z.object({
  code: z.string().min(2).max(20).trim(),
  name: z.string().min(2).max(100).trim(),
  type: z.enum(["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE", "COGS", "CONTRA"]),
  normalBalance: z.enum(["DEBIT", "CREDIT"]),
  parentId: z.string().uuid().optional(),
  description: z.string().max(300).optional(),
});
export type CreateAccountDto = z.infer<typeof CreateAccountSchema>;

export const ReverseJournalSchema = z.object({
  reason: z.string().min(2).max(300).trim(),
});
export type ReverseJournalDto = z.infer<typeof ReverseJournalSchema>;

export const CreateExpenseCategorySchema = z.object({
  name: z.string().min(2).max(100).trim(),
  description: z.string().max(300).optional(),
  accountId: z.string().uuid().optional(),
});
export type CreateExpenseCategoryDto = z.infer<typeof CreateExpenseCategorySchema>;

export const CreateExpenseSchema = z.object({
  branchId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  amount: DecimalStringSchema,
  taxAmount: DecimalStringSchema.default("0"),
  description: z.string().min(2).max(500).trim(),
  date: z.string().datetime().optional(),
  paymentMethod: z.enum(["CASH", "CARD", "BKASH", "NAGAD", "CREDIT"]).default("CASH"),
  referenceNo: z.string().max(100).optional(),
  notes: z.string().max(1000).optional(),
});
export type CreateExpenseDto = z.infer<typeof CreateExpenseSchema>;

import { z } from "zod";
import { DecimalStringSchema } from "./products";

export const PaymentSplitSchema = z.object({
  method: z.enum(["CASH", "CARD", "BKASH", "NAGAD", "ROCKET", "SSLCOMMERZ", "COMPLIMENTARY", "CREDIT"]),
  amount: DecimalStringSchema,
  referenceNo: z.string().max(200).optional(),
});

export const CreatePaymentSchema = z.object({
  orderId: z.string().uuid(),
  sessionId: z.string().uuid(),
  method: z.enum(["CASH", "CARD", "BKASH", "NAGAD", "ROCKET", "SSLCOMMERZ", "COMPLIMENTARY", "CREDIT", "MIXED"]),
  amount: DecimalStringSchema,
  tendered: DecimalStringSchema.optional(),
  splits: z.array(PaymentSplitSchema).optional(),
  idempotencyKey: z.string().uuid(),
});
export type CreatePaymentDto = z.infer<typeof CreatePaymentSchema>;

export const RefundSchema = z.object({
  orderId: z.string().uuid(),
  paymentId: z.string().uuid().optional(),
  amount: DecimalStringSchema,
  reason: z.string().min(1).max(500),
  restockItems: z.boolean().default(true),
  notes: z.string().max(1000).optional(),
});
export type RefundDto = z.infer<typeof RefundSchema>;

export const CashSessionOpenSchema = z.object({
  branchId: z.string().uuid(),
  deviceId: z.string().uuid().optional(),
  openingBalance: DecimalStringSchema,
  notes: z.string().optional(),
});
export type CashSessionOpenDto = z.infer<typeof CashSessionOpenSchema>;

export const CashSessionCloseSchema = z.object({
  closingBalance: DecimalStringSchema,
  notes: z.string().optional(),
});

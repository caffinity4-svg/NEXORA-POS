import { z } from "zod";
import { DecimalStringSchema } from "./products";

export const CartItemSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  quantity: z.number().positive().max(9999),
  unitPrice: DecimalStringSchema,
  notes: z.string().max(500).optional(),
  selectedModifiers: z.array(z.object({
    groupId: z.string().uuid(),
    optionId: z.string().uuid(),
  })).default([]),
});

export const CreateOrderSchema = z.object({
  type: z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY", "ONLINE"]).default("TAKEAWAY"),
  tableId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  branchId: z.string().uuid(),
  sessionId: z.string().uuid(),
  partySize: z.number().int().positive().optional(),
  items: z.array(CartItemSchema).min(1, "Order must have at least one item"),
  discountType: z.enum(["PERCENT", "FIXED"]).optional(),
  discountValue: DecimalStringSchema.default("0"),
  notes: z.string().max(1000).optional(),
  idempotencyKey: z.string().uuid(),
});
export type CreateOrderDto = z.infer<typeof CreateOrderSchema>;

export const UpdateOrderStatusSchema = z.object({
  status: z.enum(["CONFIRMED", "PREPARING", "READY", "SERVED", "CLOSED", "VOIDED"]),
  notes: z.string().optional(),
});

export const VoidOrderSchema = z.object({
  reason: z.string().min(1).max(500),
});

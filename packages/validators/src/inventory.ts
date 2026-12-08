import { z } from "zod";
import { DecimalStringSchema } from "./products";

export const StockAdjustmentSchema = z.object({
  warehouseId: z.string().uuid(),
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  type: z.enum(["ADJUSTMENT_IN", "ADJUSTMENT_OUT", "WASTE", "OPENING_STOCK"]),
  quantity: DecimalStringSchema,
  costPrice: DecimalStringSchema.optional(),
  batchNumber: z.string().max(100).optional(),
  expiryDate: z.string().datetime().optional(),
  notes: z.string().max(500),
  idempotencyKey: z.string().uuid(),
});
export type StockAdjustmentDto = z.infer<typeof StockAdjustmentSchema>;

export const StockTransferSchema = z.object({
  fromWarehouseId: z.string().uuid(),
  toWarehouseId: z.string().uuid(),
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  quantity: DecimalStringSchema,
  notes: z.string().max(500).optional(),
  idempotencyKey: z.string().uuid(),
});
export type StockTransferDto = z.infer<typeof StockTransferSchema>;

export const CreateWarehouseSchema = z.object({
  branchId: z.string().uuid(),
  name: z.string().min(2).max(100).trim(),
  type: z.string().max(30).default("GENERAL"),
  address: z.string().max(500).trim().optional(),
  isDefault: z.boolean().default(false),
});
export type CreateWarehouseDto = z.infer<typeof CreateWarehouseSchema>;

export const CreateSupplierSchema = z.object({
  name: z.string().min(2).max(150).trim(),
  contactPerson: z.string().max(100).trim().optional(),
  email: z.string().email().toLowerCase().trim().optional(),
  phone: z.string().max(30).trim().optional(),
  address: z.string().max(500).trim().optional(),
  paymentTerms: z.string().max(50).trim().optional(),
  notes: z.string().max(1000).optional(),
});
export type CreateSupplierDto = z.infer<typeof CreateSupplierSchema>;

export const PurchaseOrderItemInputSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  quantity: DecimalStringSchema,
  unitCost: DecimalStringSchema,
  taxRate: DecimalStringSchema.default("0"),
  batchNumber: z.string().max(100).optional(),
  expiryDate: z.string().datetime().optional(),
});

export const CreatePurchaseOrderSchema = z.object({
  branchId: z.string().uuid(),
  supplierId: z.string().uuid(),
  expectedDate: z.string().datetime().optional(),
  shippingCost: DecimalStringSchema.default("0"),
  notes: z.string().max(1000).optional(),
  items: z.array(PurchaseOrderItemInputSchema).min(1),
});
export type CreatePurchaseOrderDto = z.infer<typeof CreatePurchaseOrderSchema>;

export const ReceivePurchaseOrderSchema = z.object({
  warehouseId: z.string().uuid(),
  notes: z.string().max(500).optional(),
  idempotencyKey: z.string().uuid(),
});
export type ReceivePurchaseOrderDto = z.infer<typeof ReceivePurchaseOrderSchema>;

export const CreateIngredientSchema = z.object({
  name: z.string().min(1).max(150).trim(),
  unit: z.string().min(1).max(20).default("g"),
  costPerUnit: DecimalStringSchema.default("0"),
  description: z.string().max(500).optional(),
});
export type CreateIngredientDto = z.infer<typeof CreateIngredientSchema>;

export const CreateRecipeSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  name: z.string().min(1).max(150).trim(),
  yield: DecimalStringSchema.default("1"),
  unit: z.string().max(30).default("serving"),
  notes: z.string().max(500).optional(),
  ingredients: z
    .array(
      z.object({
        ingredientId: z.string().uuid().optional(),
        productId: z.string().uuid().optional(),
        quantity: DecimalStringSchema,
        unit: z.string().min(1).max(20),
        wastePercent: DecimalStringSchema.default("0"),
      })
    )
    .min(1),
});
export type CreateRecipeDto = z.infer<typeof CreateRecipeSchema>;

import { z } from "zod";

export const DecimalStringSchema = z
  .string()
  .regex(/^\d+(\.\d{1,4})?$/, "Must be a valid decimal number");

export const CreateCategorySchema = z.object({
  name: z.string().min(1).max(100).trim(),
  namebn: z.string().max(100).trim().optional(),
  parentId: z.string().uuid().optional(),
  sortOrder: z.number().int().min(0).default(0),
  imageUrl: z.string().url().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});
export type CreateCategoryDto = z.infer<typeof CreateCategorySchema>;
export const UpdateCategorySchema = CreateCategorySchema.partial();

export const CreateProductSchema = z.object({
  categoryId: z.string().uuid().optional(),
  name: z.string().min(1).max(200).trim(),
  namebn: z.string().max(200).trim().optional(),
  description: z.string().max(2000).optional(),
  type: z.enum(["SIMPLE", "VARIANT", "COMPOSITE", "SERVICE"]).default("SIMPLE"),
  sku: z.string().max(100).trim().optional(),
  barcode: z.string().max(100).trim().optional(),
  basePrice: DecimalStringSchema,
  costPrice: DecimalStringSchema.default("0"),
  taxRate: DecimalStringSchema.default("0"),
  imageUrl: z.string().url().optional(),
  unit: z.string().max(20).default("pcs"),
  isActive: z.boolean().default(true),
  isFavorite: z.boolean().default(false),
  trackInventory: z.boolean().default(true),
});
export type CreateProductDto = z.infer<typeof CreateProductSchema>;
export const UpdateProductSchema = CreateProductSchema.partial();

export const CreateVariantSchema = z.object({
  name: z.string().min(1).max(100).trim(),
  sku: z.string().max(100).trim().optional(),
  barcode: z.string().max(100).trim().optional(),
  price: DecimalStringSchema,
  costPrice: DecimalStringSchema.default("0"),
  attributes: z.record(z.string()).default({}),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});
export type CreateVariantDto = z.infer<typeof CreateVariantSchema>;

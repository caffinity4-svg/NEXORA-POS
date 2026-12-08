import { z } from "zod";

export const UpdateTenantSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  phone: z.string().max(20).trim().optional(),
  address: z.string().max(500).trim().optional(),
  logoUrl: z.string().url().optional(),
  industryMode: z
    .enum(["CAFE", "RESTAURANT", "SUPERMARKET", "RETAIL", "HOTEL", "BAKERY", "GENERAL"])
    .optional(),
  timezone: z.string().max(50).optional(),
  currency: z.string().max(10).optional(),
  currencySymbol: z.string().max(5).optional(),
  language: z.enum(["en", "bn"]).optional(),
  taxNumber: z.string().max(50).trim().optional(),
  settings: z.record(z.unknown()).optional(),
});
export type UpdateTenantDto = z.infer<typeof UpdateTenantSchema>;

export const CreateBranchSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  type: z.enum(["MAIN", "BRANCH", "KIOSK", "WAREHOUSE"]).default("BRANCH"),
  address: z.string().max(500).trim().optional(),
  phone: z.string().max(20).trim().optional(),
  email: z.string().email().toLowerCase().trim().optional(),
  timezone: z.string().max(50).default("Asia/Dhaka"),
  currency: z.string().max(10).default("BDT"),
  taxNumber: z.string().max(50).trim().optional(),
  isDefault: z.boolean().default(false),
});
export type CreateBranchDto = z.infer<typeof CreateBranchSchema>;

export const UpdateBranchSchema = CreateBranchSchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdateBranchDto = z.infer<typeof UpdateBranchSchema>;

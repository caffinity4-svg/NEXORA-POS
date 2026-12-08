import { z } from "zod";

export const CreateRoleSchema = z.object({
  name: z.string().min(2).max(50).trim(),
  description: z.string().max(255).trim().optional(),
  permissionIds: z.array(z.string().uuid()).min(1, "Select at least one permission"),
});
export type CreateRoleDto = z.infer<typeof CreateRoleSchema>;

export const UpdateRoleSchema = CreateRoleSchema.partial();
export type UpdateRoleDto = z.infer<typeof UpdateRoleSchema>;

export const CreateUserSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  email: z.string().email().toLowerCase().trim(),
  phone: z.string().max(20).trim().optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,
      "Password must include uppercase, lowercase, number and special character"
    ),
  roleId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
});
export type CreateUserDto = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  phone: z.string().max(20).trim().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "LOCKED"]).optional(),
  roleId: z.string().uuid().optional(),
  branchId: z.string().uuid().nullable().optional(),
});
export type UpdateUserDto = z.infer<typeof UpdateUserSchema>;

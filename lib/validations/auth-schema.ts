import { z } from "zod";

const objectId = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid identifier");

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(256),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(12).max(256),
});

export const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  name: z.string().trim().min(1).max(120),
  role: z.enum(["super_admin", "company_admin", "company_user"]),
  tenantId: objectId.nullable().optional(),
  password: z.string().min(12).max(256).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  mustChangePassword: z.boolean().optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  role: z.enum(["super_admin", "company_admin", "company_user"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  tenantId: objectId.nullable().optional(),
  password: z.string().min(12).max(256).optional(),
});

export const sessionIdSchema = z.object({ sessionId: z.string().trim().min(1).max(120) });

import User, { type IUser } from "@/lib/db/models/user";
import Tenant from "@/lib/db/models/tenant";
import type { Principal } from "@/lib/auth/session-service";
import { revokeAllForUser } from "@/lib/auth/session-service";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import { generateTempPassword } from "@/lib/auth/crypto";
import { assignableRoles, type Role } from "@/lib/config/permissions";
import {
  BusinessLogicError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors/api-errors";

export interface CreateUserInput {
  email: string;
  name: string;
  role: Role;
  tenantId?: string | null;
  password?: string;
  status?: "active" | "suspended";
  mustChangePassword?: boolean;
}

export interface PublicUser {
  _id: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string | null;
  status: string;
  mustChangePassword: boolean;
  lastLoginAt?: Date | null;
  passwordChangedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function serializeUser(user: IUser): PublicUser {
  return {
    _id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role,
    tenantId: user.tenantId ? String(user.tenantId) : null,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt ?? null,
    passwordChangedAt: user.passwordChangedAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function resolveTenantForRole(role: Role, tenantId: string | null | undefined): string | null {
  if (role === "super_admin") return null;
  if (!tenantId) {
    throw new ValidationError("A company workspace is required for this role");
  }
  return tenantId;
}

async function assertTenantExists(tenantId: string | null): Promise<void> {
  if (!tenantId) return;
  const tenant = await Tenant.exists({ _id: tenantId });
  if (!tenant) throw new NotFoundError("Tenant", tenantId);
}

export async function createUserForActor(
  actor: Principal,
  input: CreateUserInput
): Promise<{ user: PublicUser; temporaryPassword?: string }> {
  if (!assignableRoles(actor.role).includes(input.role)) {
    throw new ForbiddenError("You cannot assign this role");
  }

  let tenantId = input.tenantId ?? null;
  if (actor.role === "company_admin") {
    tenantId = actor.tenantId;
  }
  tenantId = resolveTenantForRole(input.role, tenantId);
  await assertTenantExists(tenantId);

  const exists = await User.exists({ email: input.email.toLowerCase() });
  if (exists) throw new ConflictError("User", "email");

  let password = input.password;
  let temporaryPassword: string | undefined;
  let mustChangePassword = input.mustChangePassword ?? false;

  if (!password) {
    temporaryPassword = generateTempPassword(16);
    password = temporaryPassword;
    mustChangePassword = true;
  }

  const errors = validatePasswordStrength(password);
  if (errors.length) throw new ValidationError("Password does not meet requirements", errors);

  const user = await User.create({
    email: input.email.toLowerCase(),
    name: input.name,
    passwordHash: await hashPassword(password),
    role: input.role,
    tenantId,
    status: input.status ?? "active",
    mustChangePassword,
    createdBy: actor.userId,
  });

  return { user: serializeUser(user), temporaryPassword };
}

export async function updateUserForActor(
  actor: Principal,
  targetId: string,
  input: {
    name?: string;
    role?: Role;
    status?: "active" | "suspended";
    tenantId?: string | null;
    password?: string;
  }
): Promise<PublicUser> {
  const target = await User.findById(targetId).select("+passwordHash");
  if (!target) throw new NotFoundError("User", targetId);

  if (actor.role === "company_admin") {
    if (String(target.tenantId) !== actor.tenantId) throw new NotFoundError("User", targetId);
    if (target.role === "super_admin") throw new ForbiddenError();
    if (input.role && !["company_admin", "company_user"].includes(input.role)) {
      throw new ForbiddenError("You cannot assign this role");
    }
  }

  if (target.role === "super_admin" && actor.role === "super_admin") {
    const demoting = input.role && input.role !== "super_admin";
    const suspending = input.status === "suspended";
    if (String(target._id) === actor.userId && (demoting || suspending)) {
      throw new BusinessLogicError("You cannot demote or suspend your own account");
    }
    if (demoting || suspending) {
      const remaining = await User.countDocuments({
        role: "super_admin",
        status: "active",
        _id: { $ne: target._id },
      });
      if (remaining === 0) {
        throw new BusinessLogicError("At least one active Super Admin is required");
      }
    }
  }

  let securityChanged = false;
  let sessionInvalidated = false;

  if (input.name !== undefined && input.name !== target.name) {
    target.name = input.name;
  }

  if (input.role !== undefined && input.role !== target.role) {
    if (!assignableRoles(actor.role).includes(input.role)) {
      throw new ForbiddenError("You cannot assign this role");
    }
    target.role = input.role;
    if (input.role === "super_admin") {
      target.tenantId = null;
    }
    securityChanged = true;
    sessionInvalidated = true;
  }

  if (input.tenantId !== undefined && actor.role === "super_admin") {
    const nextTenant = resolveTenantForRole(target.role, input.tenantId);
    if (nextTenant !== (target.tenantId ? String(target.tenantId) : null)) {
      await assertTenantExists(nextTenant);
      target.tenantId = nextTenant as never;
      securityChanged = true;
      sessionInvalidated = true;
    }
  }

  if (input.status !== undefined && input.status !== target.status) {
    target.status = input.status;
    securityChanged = true;
    sessionInvalidated = true;
  }

  if (input.password) {
    const errors = validatePasswordStrength(input.password);
    if (errors.length) throw new ValidationError("Password does not meet requirements", errors);
    target.passwordHash = await hashPassword(input.password);
    target.passwordChangedAt = new Date();
    target.mustChangePassword = String(target._id) !== actor.userId;
    securityChanged = true;
    sessionInvalidated = true;
  }

  if (securityChanged) {
    target.tokenVersion += 1;
  }

  await target.save();

  if (sessionInvalidated) {
    await revokeAllForUser(String(target._id), "credentials_or_role_changed");
  }

  return serializeUser(target);
}

export async function deleteUserForActor(actor: Principal, targetId: string): Promise<void> {
  if (String(actor.userId) === targetId) {
    throw new BusinessLogicError("You cannot delete your own account");
  }

  const target = await User.findById(targetId).lean();
  if (!target) throw new NotFoundError("User", targetId);

  if (actor.role === "company_admin") {
    if (String(target.tenantId) !== actor.tenantId) throw new NotFoundError("User", targetId);
    if (target.role === "super_admin") throw new ForbiddenError();
  }

  if (target.role === "super_admin") {
    const remaining = await User.countDocuments({
      role: "super_admin",
      status: "active",
      _id: { $ne: target._id },
    });
    if (remaining === 0) {
      throw new BusinessLogicError("At least one active Super Admin is required");
    }
  }

  await User.deleteOne({ _id: targetId });
  await revokeAllForUser(targetId, "user_deleted");
}

export async function listUsersForActor(
  actor: Principal,
  options: { page?: number; limit?: number; search?: string; tenantId?: string | null }
) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 25));
  const filter: Record<string, unknown> = {};

  if (actor.role === "company_admin") {
    filter.tenantId = actor.tenantId;
  } else if (actor.role === "super_admin" && options.tenantId !== undefined) {
    filter.tenantId = options.tenantId;
  }

  if (options.search) {
    const escaped = options.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { email: { $regex: escaped, $options: "i" } },
      { name: { $regex: escaped, $options: "i" } },
    ];
  }

  const [data, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("-passwordHash")
      .lean(),
    User.countDocuments(filter),
  ]);

  return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function findUserById(id: string) {
  return User.findById(id).select("-passwordHash").lean();
}

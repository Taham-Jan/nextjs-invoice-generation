import Tenant, { type ITenant, type TenantStatus } from "@/lib/db/models/tenant";
import User from "@/lib/db/models/user";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import { generateTempPassword } from "@/lib/auth/crypto";
import { revokeAllForTenant } from "@/lib/auth/session-service";
import { ValidationError, ConflictError, NotFoundError } from "@/lib/errors/api-errors";

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

async function uniqueSlug(base: string): Promise<string> {
  const root = base || "company";
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = attempt === 0 ? root : `${root}-${attempt + 1}`;
    const exists = await Tenant.exists({ slug: candidate });
    if (!exists) return candidate;
  }
  throw new ConflictError("Tenant", "slug");
}

export interface CreateTenantResult {
  tenant: ITenant;
  admin?: { email: string; temporaryPassword: string };
}

export async function createTenant(input: {
  name: string;
  slug?: string;
  adminEmail?: string;
  adminName?: string;
  adminPassword?: string;
  createdBy: string;
}): Promise<CreateTenantResult> {
  const slug = await uniqueSlug(input.slug?.trim() || slugify(input.name));
  const tenant = await Tenant.create({
    name: input.name,
    slug,
    status: "active",
    createdBy: input.createdBy,
  });

  let admin: CreateTenantResult["admin"];

  if (input.adminEmail) {
    const existing = await User.exists({ email: input.adminEmail.toLowerCase() });
    if (existing) {
      throw new ConflictError("User", "email");
    }

    const temporaryPassword = input.adminPassword ?? generateTempPassword(16);
    const errors = validatePasswordStrength(temporaryPassword);
    if (errors.length) throw new ValidationError("Admin password does not meet requirements", errors);

    await User.create({
      email: input.adminEmail.toLowerCase(),
      name: input.adminName || `${input.name} Admin`,
      passwordHash: await hashPassword(temporaryPassword),
      role: "company_admin",
      tenantId: tenant._id,
      status: "active",
      mustChangePassword: true,
      passwordChangedAt: null,
      createdBy: input.createdBy,
    });

    admin = {
      email: input.adminEmail.toLowerCase(),
      temporaryPassword: input.adminPassword ? "" : temporaryPassword,
    };
  }

  return { tenant: tenant.toObject(), admin };
}

export async function updateTenant(
  tenantId: string,
  input: { name?: string; status?: TenantStatus; suspendedReason?: string }
): Promise<ITenant> {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw new NotFoundError("Tenant", tenantId);

  if (input.name) tenant.name = input.name;
  if (input.status) {
    tenant.status = input.status;
    if (input.status === "suspended") {
      tenant.suspendedAt = new Date();
      tenant.suspendedReason = input.suspendedReason;
    } else {
      tenant.suspendedAt = null;
      tenant.suspendedReason = undefined;
    }
  }

  await tenant.save();

  if (input.status && input.status !== "active") {
    await revokeAllForTenant(tenantId, `tenant_${input.status}`);
  }

  return tenant.toObject();
}

export async function listTenants(options: {
  page?: number;
  limit?: number;
  status?: TenantStatus;
  search?: string;
}) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));
  const filter: Record<string, unknown> = {};
  if (options.status) filter.status = options.status;
  if (options.search) {
    const escaped = options.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { slug: { $regex: escaped, $options: "i" } },
    ];
  }

  const [data, total] = await Promise.all([
    Tenant.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Tenant.countDocuments(filter),
  ]);

  return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getTenant(tenantId: string): Promise<ITenant | null> {
  return Tenant.findById(tenantId).lean();
}

import Tenant, { type ITenant, type TenantStatus } from "@/lib/db/models/tenant";
import User from "@/lib/db/models/user";
import Setting from "@/lib/db/models/setting";
import FormDefinition from "@/lib/db/models/form-definition";
import DocumentTemplate from "@/lib/db/models/document-template";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import { generateTempPassword } from "@/lib/auth/crypto";
import { revokeAllForTenant } from "@/lib/auth/session-service";
import { ValidationError, ConflictError, NotFoundError } from "@/lib/errors/api-errors";
import { TENANT_OVERRIDABLE_KEYS } from "@/lib/config/settings";
import { saveInvoiceForm } from "@/lib/services/form-service";
import { getActiveInvoiceTemplate, saveInvoiceTemplate } from "@/lib/services/template-service";
import { bumpVersion } from "@/lib/redis/cache";
import { logger } from "@/lib/logger";
import type { z } from "zod";
import type { tenantOnboardingSchema } from "@/lib/validations/entities-schema";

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

type TenantOnboardingInput = z.infer<typeof tenantOnboardingSchema>;

/**
 * Provision a company and its initial workspace configuration in one request.
 * Mongo deployments in development may be standalone (no transaction support),
 * so failures after the tenant insert trigger compensating cleanup.
 */
export async function onboardTenant(
  input: TenantOnboardingInput & { createdBy: string }
): Promise<CreateTenantResult> {
  const email = input.adminEmail.toLowerCase();
  if (await User.exists({ email })) throw new ConflictError("User", "email");

  const temporaryPassword = input.adminPassword ?? generateTempPassword(16);
  const passwordErrors = validatePasswordStrength(temporaryPassword);
  if (passwordErrors.length) {
    throw new ValidationError("Admin password does not meet requirements", passwordErrors);
  }

  const passwordHash = await hashPassword(temporaryPassword);
  const slug = await uniqueSlug(input.slug?.trim() || slugify(input.name));
  const activeTemplate = await getActiveInvoiceTemplate(null);
  const tenantSettings = {
    ...input.settings,
    general: {
      ...input.settings.general,
      // Keep the workspace display name aligned with the company record.
      appName: input.name,
    },
  };

  let tenant: ITenant | null = null;

  try {
    const createdTenant = await Tenant.create({
      name: input.name,
      slug,
      status: "active",
      createdBy: input.createdBy,
    });
    tenant = createdTenant;

    await User.create({
      email,
      name: input.adminName,
      passwordHash,
      role: "company_admin",
      tenantId: createdTenant._id,
      status: "active",
      mustChangePassword: true,
      passwordChangedAt: null,
      createdBy: input.createdBy,
    });

    await Setting.insertMany(
      TENANT_OVERRIDABLE_KEYS.map((key) => ({
        scope: "tenant" as const,
        tenantId: createdTenant._id,
        key,
        value: tenantSettings[key],
        updatedBy: input.createdBy,
      }))
    );

    await saveInvoiceForm({
      tenantId: String(createdTenant._id),
      name: "Invoice form",
      definition: input.invoiceForm,
      createdBy: input.createdBy,
    });

    await saveInvoiceTemplate({
      tenantId: String(createdTenant._id),
      name: "Company invoice template",
      html: activeTemplate.html,
      css: activeTemplate.css,
      theme: {
        ...activeTemplate.theme,
        primaryColor: tenantSettings.branding.primaryColor,
        accentColor: tenantSettings.branding.accentColor,
        fontFamily: input.templateFontFamily,
      },
      createdBy: input.createdBy,
    });
  } catch (error) {
    if (tenant) {
      const tenantId = String(tenant._id);
      const cleanup = await Promise.allSettled([
        User.deleteMany({ tenantId: tenant._id }),
        Setting.deleteMany({ scope: "tenant", tenantId: tenant._id }),
        FormDefinition.deleteMany({ tenantId: tenant._id }),
        DocumentTemplate.deleteMany({ tenantId: tenant._id }),
        Tenant.deleteOne({ _id: tenant._id }),
        bumpVersion(`settings:tenant:${tenantId}`),
        bumpVersion(`form:invoice:${tenantId}`),
        bumpVersion(`template:invoice:${tenantId}`),
      ]);
      const failedCleanup = cleanup.filter((result) => result.status === "rejected");
      if (failedCleanup.length > 0) {
        logger.error("Company onboarding rollback was incomplete", {
          tenantId,
          cleanupFailures: failedCleanup.length,
        });
      }
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      if (await User.exists({ email })) throw new ConflictError("User", "email");
      throw new ConflictError("Tenant", "slug");
    }
    throw error;
  }

  if (!tenant) throw new Error("Company onboarding did not create a tenant");

  return {
    tenant: tenant.toObject(),
    admin: {
      email,
      temporaryPassword: input.adminPassword ? "" : temporaryPassword,
    },
  };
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

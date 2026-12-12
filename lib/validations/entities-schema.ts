import { z } from "zod";
import {
  brandingSettingsSchema,
  generalSettingsSchema,
  invoiceSettingsSchema,
  regionalSettingsSchema,
  taxSettingsSchema,
} from "@/lib/config/settings";
import { TEMPLATE_FONT_FAMILIES } from "@/lib/config/templates";
import { formDefinitionSchema } from "@/lib/validations/form-schema";

const objectId = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid identifier");

export const createTenantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers and dashes")
    .max(80)
    .optional(),
  adminEmail: z.string().trim().toLowerCase().email().max(254).optional(),
  adminName: z.string().trim().min(1).max(120).optional(),
  adminPassword: z.string().min(12).max(256).optional(),
});

const onboardingOptionalSlug = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  createTenantSchema.shape.slug
);

const onboardingOptionalPassword = z.preprocess(
  (value) => (typeof value === "string" && value === "" ? undefined : value),
  createTenantSchema.shape.adminPassword
);

export const tenantOnboardingSchema = z.object({
  name: createTenantSchema.shape.name,
  slug: onboardingOptionalSlug,
  adminName: z.string().trim().min(1).max(120),
  adminEmail: z.string().trim().toLowerCase().email().max(254),
  adminPassword: onboardingOptionalPassword,
  settings: z.object({
    general: generalSettingsSchema,
    branding: brandingSettingsSchema,
    regional: regionalSettingsSchema,
    tax: taxSettingsSchema,
    invoice: invoiceSettingsSchema,
  }),
  invoiceForm: formDefinitionSchema,
  templateFontFamily: z.enum(TEMPLATE_FONT_FAMILIES),
});

/** HTTP contract: the client generates an initial secret so idempotency replay data never stores it. */
export const tenantOnboardingRequestSchema = tenantOnboardingSchema.extend({
  adminPassword: z.string().min(12).max(256),
});

export const updateTenantSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  status: z.enum(["active", "suspended", "archived"]).optional(),
  suspendedReason: z.string().trim().max(500).optional(),
});

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(500),
  salesTaxRegistrationNo: z.string().trim().max(100).default(""),
  ntn: z.string().trim().max(100).default(""),
  email: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().trim().email().max(254).optional()
  ),
  phone: z.string().trim().max(40).optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  rate: z.number().min(0).max(1_000_000_000),
  gstPercent: z.number().min(0).max(100).optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const updateProductSchema = createProductSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const lineItemSchema = z.object({
  productId: objectId,
  quantity: z.number().int().min(1).max(1_000_000),
});

export const createInvoiceSchema = z.object({
  invoiceDate: z.string().trim().min(1).max(40),
  dueDate: z.string().trim().max(40).optional().nullable(),
  customerId: objectId,
  lineItems: z.array(lineItemSchema).min(1).max(100),
  reference: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(2000).optional(),
  terms: z.string().trim().max(2000).optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const voidInvoiceSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

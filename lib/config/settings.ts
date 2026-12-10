import { z } from "zod";

/**
 * Centralized configuration.
 *
 * Platform settings define defaults for the whole product. Tenants may
 * override a subset of sections. Every write is validated with the schemas
 * below, and invoices snapshot the resolved values they were created with.
 */

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const generalSettingsSchema = z.object({
  appName: z.string().trim().min(1).max(80),
  legalName: z.string().trim().min(1).max(160),
  supportEmail: z.string().trim().email().max(160),
  supportPhone: z.string().trim().max(40).default(""),
  website: z
    .preprocess(emptyToUndefined, z.string().trim().url().max(200).optional())
    .default(""),
  address: z.string().trim().max(500).default(""),
  salesTaxRegistrationNo: z.string().trim().max(100).default(""),
  ntn: z.string().trim().max(100).default(""),
});

export const brandingSettingsSchema = z.object({
  logoUrl: z
    .preprocess(emptyToUndefined, z.string().trim().url().max(500).optional())
    .default(""),
  primaryColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #047857")
    .default("#047857"),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #d97706")
    .default("#d97706"),
  invoiceFooter: z.string().trim().max(500).default(""),
});

export const regionalSettingsSchema = z.object({
  currencyCode: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter ISO currency code")
    .default("PKR"),
  currencySymbol: z.string().trim().min(1).max(6).default("Rs."),
  locale: z.string().trim().min(2).max(20).default("en-PK"),
  dateFormat: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]).default("DD/MM/YYYY"),
  timezone: z.string().trim().max(60).default("Asia/Karachi"),
  numberToWordsLocale: z
    .enum(["en", "en-PK", "en-IN", "en-US"])
    .default("en"),
});

export const taxSettingsSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Sales Tax"),
  shortLabel: z.string().trim().min(1).max(12).default("GST"),
  defaultRate: z.number().min(0).max(100).default(18),
  showTaxColumn: z.boolean().default(true),
  registrationLabel: z.string().trim().min(1).max(40).default("Sales Tax Reg. No."),
  secondaryIdLabel: z.string().trim().min(1).max(40).default("NTN"),
});

export const invoiceSettingsSchema = z.object({
  prefix: z
    .string()
    .trim()
    .max(12)
    .regex(/^[A-Za-z0-9-]*$/, "Prefix may only contain letters, numbers and dashes")
    .default("INV-"),
  padding: z.number().int().min(1).max(10).default(5),
  resetPolicy: z.enum(["never", "monthly", "yearly"]).default("yearly"),
  dueDays: z.number().int().min(0).max(365).default(14),
  terms: z.string().trim().max(2000).default("Payment is due within the stated terms."),
  notes: z.string().trim().max(2000).default(""),
  publicLinksEnabled: z.boolean().default(false),
});

export const securitySettingsSchema = z.object({
  passwordMinLength: z.number().int().min(12).max(128).default(12),
  accessTokenTtlSeconds: z.number().int().min(60).max(3600).default(900),
  refreshTokenTtlSeconds: z
    .number()
    .int()
    .min(300)
    .max(60 * 60 * 24 * 90)
    .default(60 * 60 * 24 * 30),
  sessionAbsoluteTtlSeconds: z
    .number()
    .int()
    .min(300)
    .max(60 * 60 * 24 * 30)
    .default(60 * 60 * 24 * 7),
  maxLoginAttempts: z.number().int().min(3).max(20).default(5),
  lockoutMinutes: z.number().int().min(1).max(1440).default(15),
});

export const platformSettingsSchema = z.object({
  general: generalSettingsSchema,
  branding: brandingSettingsSchema,
  regional: regionalSettingsSchema,
  tax: taxSettingsSchema,
  invoice: invoiceSettingsSchema,
  security: securitySettingsSchema,
});

export const tenantSettingsSchema = z.object({
  general: generalSettingsSchema.optional(),
  branding: brandingSettingsSchema.optional(),
  regional: regionalSettingsSchema.optional(),
  tax: taxSettingsSchema.optional(),
  invoice: invoiceSettingsSchema.optional(),
});

export type GeneralSettings = z.infer<typeof generalSettingsSchema>;
export type BrandingSettings = z.infer<typeof brandingSettingsSchema>;
export type RegionalSettings = z.infer<typeof regionalSettingsSchema>;
export type TaxSettings = z.infer<typeof taxSettingsSchema>;
export type InvoiceSettings = z.infer<typeof invoiceSettingsSchema>;
export type SecuritySettings = z.infer<typeof securitySettingsSchema>;
export type PlatformSettings = z.infer<typeof platformSettingsSchema>;
export type TenantSettingsOverrides = z.infer<typeof tenantSettingsSchema>;

export const SETTING_KEYS = [
  "general",
  "branding",
  "regional",
  "tax",
  "invoice",
  "security",
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

/** Sections a tenant is allowed to override. */
export const TENANT_OVERRIDABLE_KEYS = [
  "general",
  "branding",
  "regional",
  "tax",
  "invoice",
] as const;

export const PLATFORM_DEFAULTS: PlatformSettings = {
  general: {
    appName: process.env.NEXT_PUBLIC_APP_NAME || "Invoice Studio",
    legalName: process.env.NEXT_PUBLIC_APP_NAME || "Invoice Studio",
    supportEmail: "support@example.com",
    supportPhone: "",
    website: "",
    address: "",
    salesTaxRegistrationNo: "",
    ntn: "",
  },
  branding: {
    logoUrl: "",
    primaryColor: "#047857",
    accentColor: "#d97706",
    invoiceFooter: "Thank you for your business.",
  },
  regional: {
    currencyCode: "PKR",
    currencySymbol: "Rs.",
    locale: "en-PK",
    dateFormat: "DD/MM/YYYY",
    timezone: "Asia/Karachi",
    numberToWordsLocale: "en",
  },
  tax: {
    label: "Sales Tax",
    shortLabel: "GST",
    defaultRate: 18,
    showTaxColumn: true,
    registrationLabel: "Sales Tax Reg. No.",
    secondaryIdLabel: "NTN",
  },
  invoice: {
    prefix: "INV-",
    padding: 5,
    resetPolicy: "yearly",
    dueDays: 14,
    terms: "Payment is due within the stated terms.",
    notes: "",
    publicLinksEnabled: false,
  },
  security: {
    passwordMinLength: 12,
    accessTokenTtlSeconds: 900,
    refreshTokenTtlSeconds: 60 * 60 * 24 * 30,
    sessionAbsoluteTtlSeconds: 60 * 60 * 24 * 7,
    maxLoginAttempts: 5,
    lockoutMinutes: 15,
  },
};

export const TENANT_DEFAULTS = PLATFORM_DEFAULTS;

export function resolvePlatformSettings(
  overrides: Partial<Record<SettingKey, unknown>>
): PlatformSettings {
  const merged = {
    general: { ...PLATFORM_DEFAULTS.general, ...(overrides.general as object | undefined) },
    branding: { ...PLATFORM_DEFAULTS.branding, ...(overrides.branding as object | undefined) },
    regional: { ...PLATFORM_DEFAULTS.regional, ...(overrides.regional as object | undefined) },
    tax: { ...PLATFORM_DEFAULTS.tax, ...(overrides.tax as object | undefined) },
    invoice: { ...PLATFORM_DEFAULTS.invoice, ...(overrides.invoice as object | undefined) },
    security: { ...PLATFORM_DEFAULTS.security, ...(overrides.security as object | undefined) },
  };
  return platformSettingsSchema.parse(merged);
}

export function resolveTenantSettings(
  platform: PlatformSettings,
  overrides: Partial<Record<SettingKey, unknown>>
): PlatformSettings {
  const merged = {
    general: { ...platform.general, ...(overrides.general as object | undefined) },
    branding: { ...platform.branding, ...(overrides.branding as object | undefined) },
    regional: { ...platform.regional, ...(overrides.regional as object | undefined) },
    tax: { ...platform.tax, ...(overrides.tax as object | undefined) },
    invoice: { ...platform.invoice, ...(overrides.invoice as object | undefined) },
    // Security is platform-controlled; tenants cannot weaken it.
    security: platform.security,
  };
  return platformSettingsSchema.parse(merged);
}

/** Returns the schema for a section, used to validate writes. */
export function schemaForSettingKey(key: SettingKey) {
  return {
    general: generalSettingsSchema,
    branding: brandingSettingsSchema,
    regional: regionalSettingsSchema,
    tax: taxSettingsSchema,
    invoice: invoiceSettingsSchema,
    security: securitySettingsSchema,
  }[key];
}

export function isSettingKey(value: unknown): value is SettingKey {
  return typeof value === "string" && (SETTING_KEYS as readonly string[]).includes(value);
}

export function isTenantOverridableKey(value: unknown): value is (typeof TENANT_OVERRIDABLE_KEYS)[number] {
  return (
    typeof value === "string" &&
    (TENANT_OVERRIDABLE_KEYS as readonly string[]).includes(value)
  );
}

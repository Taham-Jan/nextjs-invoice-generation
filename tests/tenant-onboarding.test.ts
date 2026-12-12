import { describe, expect, it } from "vitest";
import { DEFAULT_INVOICE_FORM } from "@/lib/config/forms";
import { PLATFORM_DEFAULTS } from "@/lib/config/settings";
import { TEMPLATE_FONT_FAMILIES } from "@/lib/config/templates";
import {
  tenantOnboardingRequestSchema,
  tenantOnboardingSchema,
} from "@/lib/validations/entities-schema";

function validOnboardingInput() {
  return {
    name: "Northstar Studio",
    slug: "northstar-studio",
    adminName: "Avery Admin",
    adminEmail: "AVERY@NORTHSTAR.EXAMPLE",
    adminPassword: "",
    settings: {
      general: {
        ...PLATFORM_DEFAULTS.general,
        appName: "Northstar Studio",
        legalName: "Northstar Studio Limited",
        supportEmail: "finance@northstar.example",
        address: "42 Market Street",
      },
      branding: { ...PLATFORM_DEFAULTS.branding, logoUrl: "" },
      regional: { ...PLATFORM_DEFAULTS.regional },
      tax: { ...PLATFORM_DEFAULTS.tax },
      invoice: { ...PLATFORM_DEFAULTS.invoice },
    },
    invoiceForm: DEFAULT_INVOICE_FORM,
    templateFontFamily: TEMPLATE_FONT_FAMILIES[0],
  };
}

describe("tenant onboarding validation", () => {
  it("normalizes the administrator email and treats blank optional fields as omitted", () => {
    const parsed = tenantOnboardingSchema.parse({
      ...validOnboardingInput(),
      slug: "",
    });

    expect(parsed.adminEmail).toBe("avery@northstar.example");
    expect(parsed.slug).toBeUndefined();
    expect(parsed.adminPassword).toBeUndefined();
  });

  it("requires the client-generated password on the idempotent onboarding endpoint", () => {
    const input = validOnboardingInput();
    expect(tenantOnboardingRequestSchema.safeParse(input).success).toBe(false);
    expect(
      tenantOnboardingRequestSchema.safeParse({ ...input, adminPassword: "Strong-Initial1!" }).success
    ).toBe(true);
  });

  it("rejects invalid company contact, currency, and template font values", () => {
    const base = validOnboardingInput();

    expect(
      tenantOnboardingSchema.safeParse({
        ...base,
        settings: {
          ...base.settings,
          general: { ...base.settings.general, supportEmail: "not-an-email" },
        },
      }).success
    ).toBe(false);

    expect(
      tenantOnboardingSchema.safeParse({
        ...base,
        settings: {
          ...base.settings,
          regional: { ...base.settings.regional, currencyCode: "US" },
        },
      }).success
    ).toBe(false);

    expect(
      tenantOnboardingSchema.safeParse({
        ...base,
        templateFontFamily: "url(javascript:alert(1))",
      }).success
    ).toBe(false);
  });

  it("keeps required invoice integrity fields visible and required", () => {
    const base = validOnboardingInput();
    const invalidForm = {
      ...DEFAULT_INVOICE_FORM,
      coreFields: DEFAULT_INVOICE_FORM.coreFields.map((field) =>
        field.key === "customer" ? { ...field, visible: false } : field
      ),
    };

    expect(
      tenantOnboardingSchema.safeParse({ ...base, invoiceForm: invalidForm }).success
    ).toBe(false);
  });
});

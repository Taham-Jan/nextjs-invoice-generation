import { beforeEach, describe, expect, it, vi } from "vitest";

const { models, formService, templateService } = vi.hoisted(() => {
  const models = {
    tenant: {
      exists: vi.fn(async () => false),
      create: vi.fn(async (input: Record<string, unknown>) => ({
        ...input,
        _id: "tenant-1",
        toObject: () => ({ ...input, _id: "tenant-1" }),
      })),
      deleteOne: vi.fn(async () => ({ deletedCount: 1 })),
    },
    user: {
      exists: vi.fn(async () => false),
      create: vi.fn(async () => ({ _id: "user-1" })),
      deleteMany: vi.fn(async () => ({ deletedCount: 1 })),
    },
    setting: {
      insertMany: vi.fn(async () => []),
      deleteMany: vi.fn(async () => ({ deletedCount: 5 })),
    },
    form: { deleteMany: vi.fn(async () => ({ deletedCount: 1 })) },
    template: { deleteMany: vi.fn(async () => ({ deletedCount: 1 })) },
  };
  const formService = { saveInvoiceForm: vi.fn(async () => ({ id: "form-1", version: 1 })) };
  const templateService = {
    getActiveInvoiceTemplate: vi.fn(async () => ({
      name: "Platform invoice",
      html: "<html><body>{{invoice.number}}</body></html>",
      css: "",
      theme: {
        primaryColor: "#047857",
        accentColor: "#d97706",
        fontFamily: "Inter, Arial, sans-serif",
      },
    })),
    saveInvoiceTemplate: vi.fn(async () => ({ id: "template-1", version: 1 })),
  };
  return { models, formService, templateService };
});

vi.mock("@/lib/db/models/tenant", () => ({ default: models.tenant }));
vi.mock("@/lib/db/models/user", () => ({ default: models.user }));
vi.mock("@/lib/db/models/setting", () => ({ default: models.setting }));
vi.mock("@/lib/db/models/form-definition", () => ({ default: models.form }));
vi.mock("@/lib/db/models/document-template", () => ({ default: models.template }));
vi.mock("@/lib/services/form-service", () => formService);
vi.mock("@/lib/services/template-service", () => templateService);
vi.mock("@/lib/auth/password", () => ({
  hashPassword: vi.fn(async () => "password-hash"),
  validatePasswordStrength: vi.fn(() => []),
}));
vi.mock("@/lib/auth/crypto", () => ({ generateTempPassword: vi.fn(() => "Generated-Temp1!") }));
vi.mock("@/lib/auth/session-service", () => ({ revokeAllForTenant: vi.fn() }));
vi.mock("@/lib/redis/cache", () => ({ bumpVersion: vi.fn(async () => 2) }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { DEFAULT_INVOICE_FORM } from "@/lib/config/forms";
import { PLATFORM_DEFAULTS } from "@/lib/config/settings";
import { TEMPLATE_FONT_FAMILIES } from "@/lib/config/templates";
import { onboardTenant } from "@/lib/services/tenant-service";

function onboardingInput() {
  return {
    name: "Northstar Studio",
    slug: "northstar-studio",
    adminName: "Avery Admin",
    adminEmail: "avery@northstar.example",
    settings: {
      general: {
        ...PLATFORM_DEFAULTS.general,
        appName: "Northstar Studio",
        legalName: "Northstar Studio Limited",
        supportEmail: "finance@northstar.example",
      },
      branding: { ...PLATFORM_DEFAULTS.branding },
      regional: { ...PLATFORM_DEFAULTS.regional },
      tax: { ...PLATFORM_DEFAULTS.tax },
      invoice: { ...PLATFORM_DEFAULTS.invoice },
    },
    invoiceForm: DEFAULT_INVOICE_FORM,
    templateFontFamily: TEMPLATE_FONT_FAMILIES[0],
    createdBy: "super-admin-1",
  };
}

describe("company onboarding service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    models.tenant.exists.mockResolvedValue(false);
    models.user.exists.mockResolvedValue(false);
    templateService.saveInvoiceTemplate.mockResolvedValue({ id: "template-1", version: 1 });
  });

  it("creates the company, first admin, settings, invoice form, and branded template", async () => {
    const result = await onboardTenant(onboardingInput());

    expect(result.tenant._id).toBe("tenant-1");
    expect(result.admin).toEqual({
      email: "avery@northstar.example",
      temporaryPassword: "Generated-Temp1!",
    });
    expect(models.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "company_admin",
        tenantId: "tenant-1",
        mustChangePassword: true,
      })
    );
    expect(models.setting.insertMany).toHaveBeenCalledTimes(1);
    expect(formService.saveInvoiceForm).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: "tenant-1", definition: DEFAULT_INVOICE_FORM })
    );
    expect(templateService.saveInvoiceTemplate).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: "tenant-1",
        theme: expect.objectContaining({ fontFamily: TEMPLATE_FONT_FAMILIES[0] }),
      })
    );
  });

  it("compensates partial writes if template provisioning fails", async () => {
    templateService.saveInvoiceTemplate.mockRejectedValueOnce(new Error("template write failed"));

    await expect(onboardTenant(onboardingInput())).rejects.toThrow("template write failed");

    expect(models.user.deleteMany).toHaveBeenCalledWith({ tenantId: "tenant-1" });
    expect(models.setting.deleteMany).toHaveBeenCalledWith({
      scope: "tenant",
      tenantId: "tenant-1",
    });
    expect(models.form.deleteMany).toHaveBeenCalledWith({ tenantId: "tenant-1" });
    expect(models.template.deleteMany).toHaveBeenCalledWith({ tenantId: "tenant-1" });
    expect(models.tenant.deleteOne).toHaveBeenCalledWith({ _id: "tenant-1" });
  });
});

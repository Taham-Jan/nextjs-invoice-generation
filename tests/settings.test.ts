import { describe, expect, it } from "vitest";
import {
  isSettingKey,
  isTenantOverridableKey,
  PLATFORM_DEFAULTS,
  resolvePlatformSettings,
  resolveTenantSettings,
  schemaForSettingKey,
} from "@/lib/config/settings";

describe("setting keys", () => {
  it("recognises valid keys and rejects unknown ones", () => {
    expect(isSettingKey("tax")).toBe(true);
    expect(isSettingKey("security")).toBe(true);
    expect(isSettingKey("billing")).toBe(false);
  });

  it("prevents tenants from overriding platform security", () => {
    expect(isTenantOverridableKey("security")).toBe(false);
    expect(isTenantOverridableKey("tax")).toBe(true);
  });

  it("exposes a schema per key", () => {
    expect(schemaForSettingKey("invoice").safeParse(PLATFORM_DEFAULTS.invoice).success).toBe(true);
  });
});

describe("resolvePlatformSettings", () => {
  it("falls back to defaults for missing values", () => {
    const resolved = resolvePlatformSettings({});
    expect(resolved.tax.defaultRate).toBe(PLATFORM_DEFAULTS.tax.defaultRate);
    expect(resolved.regional.currencyCode).toBe(PLATFORM_DEFAULTS.regional.currencyCode);
  });

  it("merges partial overrides on top of defaults", () => {
    const resolved = resolvePlatformSettings({ tax: { defaultRate: 5 } });
    expect(resolved.tax.defaultRate).toBe(5);
    expect(resolved.tax.label).toBe(PLATFORM_DEFAULTS.tax.label);
  });

  it("rejects invalid values", () => {
    expect(() => resolvePlatformSettings({ regional: { currencyCode: "dollars" } })).toThrow();
    expect(() => resolvePlatformSettings({ branding: { primaryColor: "green" } })).toThrow();
  });
});

describe("resolveTenantSettings", () => {
  it("lets tenants override allowed sections", () => {
    const resolved = resolveTenantSettings(PLATFORM_DEFAULTS, {
      branding: { primaryColor: "#000000" },
      tax: { defaultRate: 0 },
    });
    expect(resolved.branding.primaryColor).toBe("#000000");
    expect(resolved.branding.accentColor).toBe(PLATFORM_DEFAULTS.branding.accentColor);
    expect(resolved.tax.defaultRate).toBe(0);
  });

  it("keeps platform security even if a tenant supplies it", () => {
    const resolved = resolveTenantSettings(PLATFORM_DEFAULTS, {
      security: { passwordMinLength: 4, maxLoginAttempts: 100 },
    });
    expect(resolved.security).toEqual(PLATFORM_DEFAULTS.security);
  });

  it("inherits platform values that a tenant does not override", () => {
    const platform = resolvePlatformSettings({ general: { appName: "Platform Co" } });
    const resolved = resolveTenantSettings(platform, {});
    expect(resolved.general.appName).toBe("Platform Co");
  });
});

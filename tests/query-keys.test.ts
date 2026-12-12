import { describe, expect, it } from "vitest";
import { queryKeys } from "@/lib/query-keys";

describe("query keys", () => {
  it("keeps query caches with different response shapes separate", () => {
    const keys = [
      queryKeys.settings.tenant.resolved,
      queryKeys.settings.tenant.workspaceResponse,
      queryKeys.invoiceForm.activeTenantForm,
      queryKeys.invoiceForm.tenantSettingsResponse,
      queryKeys.invoiceForm.platformSettingsResponse,
      queryKeys.invoiceForm.platformDefinition,
    ];

    expect(new Set(keys.map((key) => JSON.stringify(key))).size).toBe(keys.length);
  });
});

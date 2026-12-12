/** Query keys include the response shape when routes share the same resource. */
export const queryKeys = {
  settings: {
    platform: ["settings", "platform"] as const,
    tenant: {
      resolved: ["settings", "tenant", "resolved"] as const,
      workspaceResponse: ["settings", "tenant", "workspace-response"] as const,
    },
  },
  invoiceForm: {
    root: ["form", "invoice"] as const,
    activeTenantForm: ["form", "invoice", "active-tenant-form"] as const,
    tenantSettingsResponse: ["form", "invoice", "tenant-settings-response"] as const,
    platformSettingsResponse: ["form", "invoice", "platform-settings-response"] as const,
    platformDefinition: ["form", "invoice", "platform-definition"] as const,
  },
};

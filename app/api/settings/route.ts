import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import {
  getTenantSettings,
  getTenantSettingsOverrides,
  updateTenantSection,
  resetTenantSection,
} from "@/lib/services/settings-service";
import { tenantSettingUpdateSchema, resetSettingSchema } from "@/lib/validations/settings-schema";
import { requireTenantId } from "@/lib/auth/context";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "settings:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ principal }) => {
    const tenantId = requireTenantId(principal);
    const [settings, overrides] = await Promise.all([
      getTenantSettings(tenantId),
      getTenantSettingsOverrides(tenantId),
    ]);
    return successResponse({
      settings,
      overriddenSections: Object.keys(overrides),
    });
  },
});

export const PUT = createApiHandler({
  permission: "settings:write",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, tenantSettingUpdateSchema);
    const settings = await updateTenantSection(
      tenantId,
      body.key,
      body.value as Record<string, unknown>,
      principal.userId
    );

    await writeAudit({
      tenantId,
      actor: principal,
      action: "settings.tenant_updated",
      targetType: "Setting",
      targetId: body.key,
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ settings });
  },
});

export const DELETE = createApiHandler({
  permission: "settings:write",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, resetSettingSchema);
    const settings = await resetTenantSection(tenantId, body.key, principal.userId);

    await writeAudit({
      tenantId,
      actor: principal,
      action: "settings.tenant_reset",
      targetType: "Setting",
      targetId: body.key,
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ settings });
  },
});

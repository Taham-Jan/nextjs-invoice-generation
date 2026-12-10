import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { getPlatformSettings, updatePlatformSection } from "@/lib/services/settings-service";
import { platformSettingUpdateSchema } from "@/lib/validations/settings-schema";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "platform:read",
  rateLimit: "read",
  handler: async () => {
    const settings = await getPlatformSettings();
    return successResponse({ settings });
  },
});

export const PUT = createApiHandler({
  permission: "platform:write",
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const body = await validateBody(request, platformSettingUpdateSchema);
    const settings = await updatePlatformSection(
      body.key,
      body.value as Record<string, unknown>,
      principal.userId
    );

    await writeAudit({
      actor: principal,
      action: "settings.platform_updated",
      targetType: "Setting",
      targetId: body.key,
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ settings });
  },
});

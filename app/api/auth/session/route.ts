import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { ROLE_LABELS, ROLE_PERMISSIONS } from "@/lib/config/permissions";
import { getPlatformSettings } from "@/lib/services/settings-service";

export const GET = createApiHandler({
  allowPasswordChangePending: true,
  rateLimit: "read",
  handler: async ({ principal }) => {
    const settings = await getPlatformSettings();
    return successResponse({
      user: {
        id: principal.userId,
        email: principal.email,
        name: principal.name,
        role: principal.role,
        roleLabel: ROLE_LABELS[principal.role],
        tenantId: principal.tenantId,
        tenantName: principal.tenantName,
        tenantSlug: principal.tenantSlug,
        mustChangePassword: principal.mustChangePassword,
        permissions: ROLE_PERMISSIONS[principal.role],
      },
      app: {
        name: settings.general.appName,
        primaryColor: settings.branding.primaryColor,
        accentColor: settings.branding.accentColor,
        logoUrl: settings.branding.logoUrl,
      },
      regional: settings.regional,
      tax: settings.tax,
    });
  },
});

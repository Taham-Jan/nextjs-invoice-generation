import "server-only";

import { getPrincipalFromCookies } from "./context";
import type { Principal } from "./session-service";
import { ROLE_LABELS, ROLE_PERMISSIONS } from "@/lib/config/permissions";
import { getPlatformSettings, getTenantSettings } from "@/lib/services/settings-service";
import type { SessionPayload } from "@/lib/types/session";

/**
 * Build the client-facing session payload from the request cookies. Resolving
 * this on the server lets the dashboard render its navigation on the first
 * paint instead of flashing an empty shell while the client fetches.
 */
export async function buildSessionPayload(principal: Principal): Promise<SessionPayload> {
  const settings = principal.tenantId
    ? await getTenantSettings(principal.tenantId)
    : await getPlatformSettings();

  return {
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
      permissions: [...ROLE_PERMISSIONS[principal.role]],
    },
    app: {
      name: settings.general.appName,
      primaryColor: settings.branding.primaryColor,
      accentColor: settings.branding.accentColor,
      logoUrl: settings.branding.logoUrl,
    },
    regional: settings.regional,
    tax: settings.tax,
  };
}

/**
 * Best-effort server-side session lookup. Returns null when the access token is
 * missing/expired or any dependency is unavailable; the client provider then
 * falls back to its refresh-aware session query.
 */
export async function getSessionPayloadFromCookies(): Promise<SessionPayload | null> {
  try {
    const principal = await getPrincipalFromCookies();
    if (!principal) return null;
    return await buildSessionPayload(principal);
  } catch {
    return null;
  }
}

import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { changePasswordSchema } from "@/lib/validations/auth-schema";
import { changeOwnPassword } from "@/lib/services/auth-service";
import { revokeAllForUser } from "@/lib/auth/session-service";
import { establishSession, applySessionCookies } from "@/lib/auth/session-issue";
import { getPlatformSettings } from "@/lib/services/settings-service";
import { writeAudit } from "@/lib/services/audit-service";
import User from "@/lib/db/models/user";
import { NotFoundError } from "@/lib/errors/api-errors";
import { clientIp } from "@/lib/redis/rate-limit";

export const POST = createApiHandler({
  allowPasswordChangePending: true,
  rateLimit: "passwordChange",
  handler: async ({ request, principal, requestId }) => {
    const body = await validateBody(request, changePasswordSchema);
    const settings = await getPlatformSettings();

    await changeOwnPassword({
      userId: principal.userId,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      passwordMinLength: settings.security.passwordMinLength,
    });

    // Invalidate every existing session (other devices + current token version).
    await revokeAllForUser(principal.userId, "password_changed");

    const user = await User.findById(principal.userId).select("+passwordHash").lean();
    if (!user) throw new NotFoundError("User", principal.userId);

    const tokens = await establishSession(user, request);
    const response = successResponse({ changed: true });
    applySessionCookies(response, tokens);

    await writeAudit({
      tenantId: principal.tenantId,
      actor: principal,
      action: "auth.password_changed",
      targetType: "User",
      targetId: principal.userId,
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return response;
  },
});

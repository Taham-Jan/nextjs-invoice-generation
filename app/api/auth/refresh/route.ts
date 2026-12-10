import { createPublicHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { getRefreshToken } from "@/lib/auth/cookies";
import { rotateSession } from "@/lib/auth/session-service";
import { applySessionCookies, clearSessionCookies } from "@/lib/auth/session-issue";
import { signAccessToken } from "@/lib/auth/jwt";
import User from "@/lib/db/models/user";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";
import { logger } from "@/lib/logger";

export const POST = createPublicHandler({
  rateLimit: "refresh",
  rateLimitKey: (request) => `refresh:${clientIp(request)}`,
  handler: async ({ request, requestId }) => {
    const token = getRefreshToken(request);

    const unauthorized = () => {
      const response = successResponse<null>(null, 401);
      clearSessionCookies(response);
      return response;
    };

    if (!token) return unauthorized();

    const result = await rotateSession(token, {
      userAgent: request.headers.get("user-agent") ?? undefined,
      ip: clientIp(request),
    });

    if (result.status !== "rotated") {
      if (result.status === "reused") {
        logger.warn("Refresh token reuse detected", { requestId });
        await writeAudit({
          actor: null,
          action: "auth.refresh_reuse_detected",
          targetType: "Session",
          ip: clientIp(request),
          requestId,
        });
      }
      return unauthorized();
    }

    const user = await User.findById(result.userId).lean();
    if (!user || user.status !== "active") {
      return unauthorized();
    }

    const accessToken = await signAccessToken({
      userId: String(user._id),
      sessionId: String(result.session._id),
      tenantId: user.tenantId ? String(user.tenantId) : null,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    const response = successResponse({
      user: {
        id: String(user._id),
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId ? String(user.tenantId) : null,
        mustChangePassword: user.mustChangePassword,
      },
    });
    applySessionCookies(response, { accessToken, refreshToken: result.refreshToken });
    return response;
  },
});

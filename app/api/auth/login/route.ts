import { createPublicHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { ApiError, ForbiddenError, UnauthorizedError } from "@/lib/errors/api-errors";
import { loginSchema } from "@/lib/validations/auth-schema";
import { verifyCredentials } from "@/lib/services/auth-service";
import { establishSession, applySessionCookies } from "@/lib/auth/session-issue";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";
import { logger } from "@/lib/logger";

export const POST = createPublicHandler({
  rateLimit: "login",
  rateLimitKey: (request) => `login:${clientIp(request)}`,
  handler: async ({ request, requestId }) => {
    let email = "";
    try {
      const body = await request.json().catch(() => null);
      const parsed = loginSchema.safeParse(body);
      if (!parsed.success) {
        throw new UnauthorizedError("Invalid email or password");
      }
      email = parsed.data.email;

      const result = await verifyCredentials(parsed.data.email, parsed.data.password);

      if (result.status === "locked") {
        throw new ApiError(423, "Account temporarily locked. Try again later.", "ACCOUNT_LOCKED", {
          retryAt: result.until.toISOString(),
        });
      }

      if (result.status === "tenant_inactive") {
        throw new ForbiddenError("This company workspace is not active");
      }

      if (result.status !== "ok") {
        await writeAudit({
          actor: null,
          action: "auth.login_failed",
          targetType: "User",
          metadata: { email },
          ip: clientIp(request),
          userAgent: request.headers.get("user-agent") ?? undefined,
          requestId,
        });
        throw new UnauthorizedError("Invalid email or password");
      }

      const user = result.user;
      const tokens = await establishSession(user, request);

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

      applySessionCookies(response, tokens);

      await writeAudit({
        tenantId: user.tenantId ? String(user.tenantId) : null,
        actor: { userId: String(user._id), email: user.email, role: user.role },
        action: "auth.login",
        targetType: "User",
        targetId: String(user._id),
        ip: clientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
        requestId,
      });

      return response;
    } catch (error) {
      logger.warn("Login attempt rejected", { email, requestId });
      throw error;
    }
  },
});

import { type NextRequest, type NextResponse } from "next/server";
import { createHash } from "crypto";
import connectDB from "@/lib/db/connection";
import { ApiError, ForbiddenError, RateLimitError, ValidationError } from "@/lib/errors/api-errors";
import { getRequestId, logger } from "@/lib/logger";
import { requirePrincipal, assertPermission, requireTenantId } from "@/lib/auth/context";
import { verifyCsrf } from "@/lib/auth/cookies";
import { consumeRateLimit, clientIp, type LimiterName } from "@/lib/redis/rate-limit";
import { applyRateLimitHeaders, handleError } from "@/lib/api/route-handler";
import { runIdempotent } from "@/lib/api/idempotency";
import type { Principal } from "@/lib/auth/session-service";
import type { Permission } from "@/lib/config/permissions";

export interface ApiContext<P = Record<string, string>> {
  request: NextRequest;
  principal: Principal;
  params: P;
  requestId: string;
}

type RouteContext<P> = { params: Promise<P> };

export interface GuardOptions<P = Record<string, string>> {
  permission?: Permission;
  tenantRequired?: boolean;
  rateLimit?: LimiterName;
  /** Allow access while the user must change their password. */
  allowPasswordChangePending?: boolean;
  /** Require a signed idempotency key for unsafe methods. */
  idempotent?: boolean;
  handler: (ctx: ApiContext<P>) => Promise<NextResponse>;
}

function isUnsafe(method: string): boolean {
  return !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

export function createApiHandler<P = Record<string, string>>(
  options: GuardOptions<P>
): (request: NextRequest, context: RouteContext<P>) => Promise<NextResponse> {
  return async (request, context) => {
    const requestId = getRequestId(request);
    try {
      await connectDB();

      if (isUnsafe(request.method) && !verifyCsrf(request)) {
        throw new ForbiddenError("Invalid CSRF token");
      }

      const principal = await requirePrincipal(request);

      if (principal.mustChangePassword && !options.allowPasswordChangePending) {
        throw new ApiError(
          403,
          "Password change required before continuing",
          "PASSWORD_CHANGE_REQUIRED"
        );
      }

      if (options.permission) {
        assertPermission(principal, options.permission);
      }

      if (options.tenantRequired) {
        requireTenantId(principal);
      }

      let limit;
      if (options.rateLimit) {
        // Key on the route path, not the full URL: a query string must not let
        // a caller mint fresh limiter buckets and bypass throttling.
        limit = await consumeRateLimit(
          options.rateLimit,
          `${principal.userId}:${request.method}:${request.nextUrl.pathname}`
        );
        if (!limit.allowed) {
          throw new RateLimitError(undefined, limit.retryAfterSeconds);
        }
      }

      const params = (await context?.params) ?? ({} as P);

      const execute = () =>
        options.handler({ request, principal, params, requestId });

      let response: NextResponse;
      if (options.idempotent && isUnsafe(request.method)) {
        const key = request.headers.get("idempotency-key");
        if (!key || key.length < 8 || key.length > 200) {
          throw new ValidationError("A valid Idempotency-Key header is required");
        }
        const body = await request.clone().arrayBuffer();
        const fingerprint = createHash("sha256")
          .update(request.headers.get("content-type") ?? "")
          .update(Buffer.from(body))
          .digest("hex");
        const result = await runIdempotent(
          `${principal.userId}:${request.nextUrl.pathname}:${key}`,
          fingerprint,
          execute
        );
        response = result.response;
      } else {
        response = await execute();
      }

      if (limit) applyRateLimitHeaders(response, limit);
      response.headers.set("x-request-id", requestId);
      return response;
    } catch (error) {
      const response = handleError(error, requestId);
      response.headers.set("x-request-id", requestId);
      return response;
    }
  };
}

export interface PublicGuardOptions {
  rateLimit?: LimiterName;
  rateLimitKey?: (request: NextRequest) => string;
  handler: (ctx: { request: NextRequest; requestId: string }) => Promise<NextResponse>;
}

/** Handler for unauthenticated endpoints (login, refresh, public invoice). */
export function createPublicHandler(
  options: PublicGuardOptions
): (request: NextRequest) => Promise<NextResponse> {
  return async (request) => {
    const requestId = getRequestId(request);
    try {
      await connectDB();

      if (isUnsafe(request.method) && !verifyCsrf(request)) {
        throw new ForbiddenError("Invalid CSRF token");
      }

      let limit;
      if (options.rateLimit) {
        const key =
          options.rateLimitKey?.(request) ??
          `${clientIp(request)}:${request.nextUrl.pathname}`;
        limit = await consumeRateLimit(options.rateLimit, key);
        if (!limit.allowed) {
          throw new RateLimitError(undefined, limit.retryAfterSeconds);
        }
      }

      const response = await options.handler({ request, requestId });
      if (limit) applyRateLimitHeaders(response, limit);
      response.headers.set("x-request-id", requestId);
      return response;
    } catch (error) {
      logger.debug("Public API error", { requestId });
      const response = handleError(error, requestId);
      response.headers.set("x-request-id", requestId);
      return response;
    }
  };
}

import type { NextRequest, NextResponse } from "next/server";
import { successResponse } from "@/lib/api/route-handler";
import { clearSessionCookies } from "@/lib/auth/session-issue";
import { getAccessToken, getRefreshToken, verifyCsrf } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { revokeSession } from "@/lib/auth/session-service";
import { sha256 } from "@/lib/auth/crypto";
import connectDB from "@/lib/db/connection";
import Session from "@/lib/db/models/session";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";
import { getRequestId, logger } from "@/lib/logger";

/**
 * Logout is intentionally resilient: the auth cookies are always cleared, even
 * when Mongo/Redis are unavailable. A failed revocation must never leave the
 * browser in a half-signed-in state.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(request);
  const accessToken = getAccessToken(request);
  const refreshToken = getRefreshToken(request);

  let sessionId: string | null = null;
  let userId: string | null = null;

  if (accessToken) {
    const claims = await verifyAccessToken(accessToken);
    if (claims) {
      sessionId = claims.sid;
      userId = claims.sub;
    }
  }

  try {
    if (!sessionId && refreshToken) {
      await connectDB();
      const session = await Session.findOne({ refreshTokenHash: sha256(refreshToken) })
        .select("_id userId")
        .lean();
      if (session) {
        sessionId = String(session._id);
        userId = String(session.userId);
      }
    }

    if (sessionId) {
      await connectDB();
      await revokeSession(sessionId, "logout");
    }
  } catch (error) {
    logger.warn("Logout revocation failed; clearing cookies anyway", {
      requestId,
      error: error instanceof Error ? error.message : "unknown",
    });
  }

  const response = successResponse({ loggedOut: true });
  clearSessionCookies(response);

  if (userId) {
    try {
      await writeAudit({
        actor: null,
        action: "auth.logout",
        targetType: "User",
        targetId: userId,
        ip: clientIp(request),
        requestId,
      });
    } catch {
      // Audit failures must not block logout.
    }
  }

  // CSRF is checked for parity with other unsafe endpoints, but it never
  // prevents cookie clearing.
  if (!verifyCsrf(request)) {
    logger.debug("Logout accepted without a valid CSRF token", { requestId });
  }

  return response;
}

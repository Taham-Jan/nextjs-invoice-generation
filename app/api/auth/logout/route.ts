import { createPublicHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { getAccessToken, getRefreshToken } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { revokeSession } from "@/lib/auth/session-service";
import { sha256 } from "@/lib/auth/crypto";
import { clearSessionCookies } from "@/lib/auth/session-issue";
import Session from "@/lib/db/models/session";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const POST = createPublicHandler({
  handler: async ({ request, requestId }) => {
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

    if (!sessionId && refreshToken) {
      const session = await Session.findOne({ refreshTokenHash: sha256(refreshToken) })
        .select("_id userId")
        .lean();
      if (session) {
        sessionId = String(session._id);
        userId = String(session.userId);
      }
    }

    if (sessionId) {
      await revokeSession(sessionId, "logout");
    }

    const response = successResponse({ loggedOut: true });
    clearSessionCookies(response);

    if (userId) {
      await writeAudit({
        actor: null,
        action: "auth.logout",
        targetType: "User",
        targetId: userId,
        ip: clientIp(request),
        requestId,
      });
    }

    return response;
  },
});

import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { listActiveSessions, revokeSession } from "@/lib/auth/session-service";
import { NotFoundError } from "@/lib/errors/api-errors";
import { writeAudit } from "@/lib/services/audit-service";
import Session from "@/lib/db/models/session";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  allowPasswordChangePending: true,
  rateLimit: "read",
  handler: async ({ principal }) => {
    const sessions = await listActiveSessions(principal.userId);
    return successResponse({
      sessions: sessions.map((session) => ({
        id: String(session._id),
        current: String(session._id) === principal.sessionId,
        userAgent: session.userAgent ?? null,
        ip: session.ip ?? null,
        createdAt: session.createdAt,
        lastUsedAt: session.lastUsedAt,
        expiresAt: session.expiresAt,
      })),
    });
  },
});

export const DELETE = createApiHandler({
  allowPasswordChangePending: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const url = new URL(request.url);
    const targetId = url.searchParams.get("id");
    if (!targetId) throw new NotFoundError("Session");

    const target = await Session.findOne({ _id: targetId, userId: principal.userId })
      .select("_id")
      .lean();
    if (!target) throw new NotFoundError("Session", targetId);

    if (String(target._id) === principal.sessionId) {
      throw new NotFoundError("Session", targetId);
    }

    await revokeSession(String(target._id), "revoked_by_user");
    await writeAudit({
      tenantId: principal.tenantId,
      actor: principal,
      action: "auth.session_revoked",
      targetType: "Session",
      targetId: String(target._id),
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ revoked: true });
  },
});

import Session, { type ISession } from "@/lib/db/models/session";
import User from "@/lib/db/models/user";
import Tenant from "@/lib/db/models/tenant";
import { randomToken, sha256 } from "./crypto";
import { randomUUID } from "crypto";
import { getEnv } from "@/lib/env";
import { cacheGetJson, cacheSetJson, cacheDelete } from "@/lib/redis/cache";
import type { Role } from "@/lib/config/permissions";
import { logger } from "@/lib/logger";

export interface Principal {
  userId: string;
  sessionId: string;
  tenantId: string | null;
  tenantName: string | null;
  tenantSlug: string | null;
  tenantStatus: string | null;
  role: Role;
  email: string;
  name: string;
  tokenVersion: number;
  mustChangePassword: boolean;
}

const SESSION_CACHE_TTL = 20;

function sessionCacheKey(sessionId: string): string {
  return `sess:${sessionId}`;
}

export interface IssuedSession {
  session: ISession;
  refreshToken: string;
}

function refreshExpiry(absoluteExpiresAt: Date): Date {
  const env = getEnv();
  const sliding = new Date(Date.now() + env.REFRESH_TOKEN_TTL_SECONDS * 1000);
  return sliding < absoluteExpiresAt ? sliding : absoluteExpiresAt;
}

export async function createSession(input: {
  userId: string;
  tenantId: string | null;
  userAgent?: string;
  ip?: string;
  familyId?: string;
}): Promise<IssuedSession> {
  const env = getEnv();
  const refreshToken = randomToken(32);
  const absoluteExpiresAt = new Date(
    Date.now() + env.SESSION_ABSOLUTE_TTL_SECONDS * 1000
  );

  const session = await Session.create({
    userId: input.userId,
    tenantId: input.tenantId,
    familyId: input.familyId ?? randomUUID(),
    refreshTokenHash: sha256(refreshToken),
    userAgent: input.userAgent?.slice(0, 500),
    ip: input.ip?.slice(0, 100),
    expiresAt: refreshExpiry(absoluteExpiresAt),
    absoluteExpiresAt,
    lastUsedAt: new Date(),
  });

  return { session, refreshToken };
}

export async function revokeSession(
  sessionId: string,
  reason = "revoked"
): Promise<void> {
  await Session.updateOne(
    { _id: sessionId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  await cacheDelete(sessionCacheKey(sessionId));
}

export async function revokeFamily(familyId: string, reason = "revoked"): Promise<void> {
  const sessions = await Session.find({ familyId, revokedAt: null }).select("_id").lean();
  await Session.updateMany(
    { familyId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  await Promise.all(sessions.map((session) => cacheDelete(sessionCacheKey(String(session._id)))));
  logger.warn("Session family revoked", { familyId, reason, count: sessions.length });
}

export async function revokeAllForUser(userId: string, reason = "revoked"): Promise<void> {
  const sessions = await Session.find({ userId, revokedAt: null }).select("_id").lean();
  await Session.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  await Promise.all(sessions.map((session) => cacheDelete(sessionCacheKey(String(session._id)))));
}

export async function revokeAllForTenant(tenantId: string, reason = "tenant_suspended"): Promise<void> {
  const sessions = await Session.find({ tenantId, revokedAt: null }).select("_id").lean();
  await Session.updateMany(
    { tenantId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  await Promise.all(sessions.map((session) => cacheDelete(sessionCacheKey(String(session._id)))));
}

export type RotateResult =
  | { status: "rotated"; session: ISession; refreshToken: string; userId: string; tenantId: string | null }
  | { status: "invalid" }
  | { status: "reused" }
  | { status: "expired" };

export async function rotateSession(
  refreshToken: string,
  meta: { userAgent?: string; ip?: string }
): Promise<RotateResult> {
  const hash = sha256(refreshToken);
  const existing = await Session.findOne({ refreshTokenHash: hash });

  if (!existing) return { status: "invalid" };

  if (existing.revokedAt) {
    await revokeFamily(existing.familyId, "refresh_token_reuse_detected");
    return { status: "reused" };
  }

  const now = new Date();
  if (existing.expiresAt <= now || existing.absoluteExpiresAt <= now) {
    await revokeSession(String(existing._id), "expired");
    return { status: "expired" };
  }

  const user = await User.findById(existing.userId).lean();
  if (!user || user.status !== "active") {
    await revokeSession(String(existing._id), "user_inactive");
    return { status: "invalid" };
  }

  if (user.tenantId) {
    const tenant = await Tenant.findById(user.tenantId).select("status").lean();
    if (!tenant || tenant.status !== "active") {
      await revokeSession(String(existing._id), "tenant_inactive");
      return { status: "invalid" };
    }
  }

  const refreshTokenNext = randomToken(32);
  const nextSession = await Session.create({
    userId: existing.userId,
    tenantId: existing.tenantId,
    familyId: existing.familyId,
    refreshTokenHash: sha256(refreshTokenNext),
    userAgent: meta.userAgent?.slice(0, 500),
    ip: meta.ip?.slice(0, 100),
    expiresAt: refreshExpiry(existing.absoluteExpiresAt),
    absoluteExpiresAt: existing.absoluteExpiresAt,
    lastUsedAt: new Date(),
  });

  const rotation = await Session.findOneAndUpdate(
    {
      _id: existing._id,
      refreshTokenHash: hash,
      revokedAt: null,
      expiresAt: { $gt: now },
      absoluteExpiresAt: { $gt: now },
    },
    {
      $set: {
        revokedAt: now,
        revokedReason: "rotated",
        replacedBy: nextSession._id,
      },
    },
    { returnDocument: "after" }
  );

  if (!rotation) {
    // Another refresh consumed this token after our initial read. Remove this
    // request's unused replacement, then revoke the family as token reuse.
    await Session.deleteOne({ _id: nextSession._id });
    await revokeFamily(existing.familyId, "refresh_token_reuse_detected");
    return { status: "reused" };
  }

  await cacheDelete(sessionCacheKey(String(existing._id)));

  return {
    status: "rotated",
    session: nextSession,
    refreshToken: refreshTokenNext,
    userId: String(existing.userId),
    tenantId: existing.tenantId ? String(existing.tenantId) : null,
  };
}

/**
 * Resolve and validate a session, using Redis as a short-lived cache and
 * MongoDB as the source of truth.
 */
export async function resolvePrincipal(sessionId: string): Promise<Principal | null> {
  const cached = await cacheGetJson<Principal>(sessionCacheKey(sessionId));
  if (cached) return cached;

  const session = await Session.findOne({ _id: sessionId, revokedAt: null }).lean();
  if (!session) return null;

  const now = new Date();
  if (session.expiresAt <= now || session.absoluteExpiresAt <= now) {
    await revokeSession(sessionId, "expired");
    return null;
  }

  const user = await User.findById(session.userId).lean();
  if (!user || user.status !== "active") {
    await revokeSession(sessionId, "user_inactive");
    return null;
  }

  let tenantName: string | null = null;
  let tenantSlug: string | null = null;
  let tenantStatus: string | null = null;

  if (user.tenantId) {
    const tenant = await Tenant.findById(user.tenantId).lean();
    if (!tenant || tenant.status !== "active") {
      await revokeSession(sessionId, "tenant_inactive");
      return null;
    }
    tenantName = tenant.name;
    tenantSlug = tenant.slug;
    tenantStatus = tenant.status;
  }

  const principal: Principal = {
    userId: String(user._id),
    sessionId,
    tenantId: user.tenantId ? String(user.tenantId) : null,
    tenantName,
    tenantSlug,
    tenantStatus,
    role: user.role,
    email: user.email,
    name: user.name,
    tokenVersion: user.tokenVersion,
    mustChangePassword: user.mustChangePassword,
  };

  await cacheSetJson(sessionCacheKey(sessionId), principal, SESSION_CACHE_TTL);
  return principal;
}

export async function listActiveSessions(userId: string) {
  return Session.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
    absoluteExpiresAt: { $gt: new Date() },
  })
    .sort({ lastUsedAt: -1, createdAt: -1 })
    .select("_id userAgent ip createdAt lastUsedAt expiresAt")
    .lean();
}

export async function touchSession(sessionId: string): Promise<void> {
  await Session.updateOne({ _id: sessionId }, { $set: { lastUsedAt: new Date() } });
}

export async function purgeExpiredSessions(): Promise<number> {
  const result = await Session.deleteMany({
    $or: [{ expiresAt: { $lte: new Date() } }, { absoluteExpiresAt: { $lte: new Date() } }],
  });
  return result.deletedCount ?? 0;
}

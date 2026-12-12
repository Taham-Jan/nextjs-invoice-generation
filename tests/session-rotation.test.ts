import { beforeEach, describe, expect, it, vi } from "vitest";

const { state, sessionModel, userModel, tenantModel, tokens } = vi.hoisted(() => {
  const state = {
    source: null as Record<string, unknown> | null,
    sessions: [] as Array<Record<string, unknown>>,
    nextId: 0,
  };

  const sessionModel = {
    findOne: vi.fn(async () => (state.source ? { ...state.source } : null)),
    create: vi.fn(async (input: Record<string, unknown>) => {
      const row = { _id: `replacement-${++state.nextId}`, revokedAt: null, ...input };
      state.sessions.push(row);
      return row;
    }),
    findOneAndUpdate: vi.fn(async (_filter: unknown, update: { $set: Record<string, unknown> }) => {
      if (!state.source || state.source.revokedAt !== null) return null;
      Object.assign(state.source, update.$set);
      return { ...state.source };
    }),
    deleteOne: vi.fn(async ({ _id }: { _id: string }) => {
      state.sessions = state.sessions.filter((session) => session._id !== _id);
      return { deletedCount: 1 };
    }),
    find: vi.fn(() => ({
      select: () => ({
        lean: async () => state.sessions
          .filter((session) => session.familyId === state.source?.familyId && session.revokedAt === null)
          .map(({ _id }) => ({ _id })),
      }),
    })),
    updateMany: vi.fn(async ({ familyId }: { familyId: string }, { $set }: { $set: Record<string, unknown> }) => {
      state.sessions = state.sessions.map((session) =>
        session.familyId === familyId && session.revokedAt === null
          ? { ...session, ...$set }
          : session
      );
      return { modifiedCount: state.sessions.length };
    }),
  };

  const userModel = {
    findById: vi.fn(() => ({
      lean: async () => ({ _id: "user-1", status: "active", tenantId: null }),
    })),
  };
  const tenantModel = { findById: vi.fn() };
  const tokens = { next: 0 };

  return { state, sessionModel, userModel, tenantModel, tokens };
});

vi.mock("@/lib/db/models/session", () => ({ default: sessionModel }));
vi.mock("@/lib/db/models/user", () => ({ default: userModel }));
vi.mock("@/lib/db/models/tenant", () => ({ default: tenantModel }));
vi.mock("@/lib/auth/crypto", () => ({
  randomToken: () => `replacement-token-${++tokens.next}`,
  sha256: (value: string) => `hash:${value}`,
}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    REFRESH_TOKEN_TTL_SECONDS: 60 * 60,
    SESSION_ABSOLUTE_TTL_SECONDS: 60 * 60 * 24,
  }),
}));
vi.mock("@/lib/redis/cache", () => ({
  cacheGetJson: vi.fn(async () => null),
  cacheSetJson: vi.fn(async () => undefined),
  cacheDelete: vi.fn(async () => undefined),
}));
vi.mock("@/lib/logger", () => ({ logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }));

import { rotateSession } from "@/lib/auth/session-service";

describe("refresh session rotation", () => {
  beforeEach(() => {
    const now = Date.now();
    state.source = {
      _id: "source-session",
      userId: "user-1",
      familyId: "family-1",
      refreshTokenHash: "hash:old-refresh-token",
      revokedAt: null,
      expiresAt: new Date(now + 60_000),
      absoluteExpiresAt: new Date(now + 120_000),
    };
    state.sessions = [];
    state.nextId = 0;
    tokens.next = 0;
    vi.clearAllMocks();
  });

  it("allows only one concurrent request to consume a refresh token", async () => {
    const results = await Promise.all([
      rotateSession("old-refresh-token", {}),
      rotateSession("old-refresh-token", {}),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual(["reused", "rotated"]);
    expect(sessionModel.findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(state.source?.revokedAt).toBeInstanceOf(Date);
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0].revokedAt).toBeInstanceOf(Date);
  });
});

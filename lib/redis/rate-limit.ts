import { RateLimiterRedis } from "rate-limiter-flexible";
import { createHash } from "crypto";
import { isIP } from "node:net";
import { getEnv } from "@/lib/env";
import { getRateLimitRedis, redisKey } from "@/lib/redis/client";
import { logger } from "@/lib/logger";

export type LimiterName =
  | "login"
  | "refresh"
  | "mutation"
  | "read"
  | "publicInvoice"
  | "templatePreview"
  | "passwordChange";

interface LimiterConfig {
  points: number;
  duration: number; // seconds
  blockDuration?: number; // seconds
  failClosed: boolean;
}

const CONFIGS: Record<LimiterName, LimiterConfig> = {
  // Per-IP login throttle. Account lockout (5 failed attempts) remains the
  // primary brute-force control, so the IP ceiling stays high enough for shared
  // office/NAT addresses. Set TRUST_PROXY_HEADERS=true behind a trusted proxy.
  login: { points: 15, duration: 15 * 60, blockDuration: 15 * 60, failClosed: true },
  refresh: { points: 30, duration: 60, blockDuration: 60, failClosed: true },
  mutation: { points: 60, duration: 60, blockDuration: 60, failClosed: true },
  read: { points: 120, duration: 60, failClosed: false },
  publicInvoice: { points: 60, duration: 60, failClosed: false },
  templatePreview: { points: 20, duration: 60, failClosed: true },
  passwordChange: { points: 5, duration: 60 * 60, blockDuration: 60 * 60, failClosed: true },
};

const limiterCache = new Map<LimiterName, RateLimiterRedis>();

function getLimiter(name: LimiterName): RateLimiterRedis {
  const existing = limiterCache.get(name);
  if (existing) return existing;
  const config = CONFIGS[name];
  const limiter = new RateLimiterRedis({
    storeClient: getRateLimitRedis(),
    keyPrefix: redisKey("rl", name),
    points: config.points,
    duration: config.duration,
    blockDuration: config.blockDuration,
    inMemoryBlockOnConsumed: config.points,
    inMemoryBlockDuration: config.blockDuration,
  });
  limiterCache.set(name, limiter);
  return limiter;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
  retryAfterSeconds: number;
}

function hashKey(raw: string): string {
  return createHash("sha256")
    .update(`${getEnv().RATE_LIMIT_SALT}:${raw}`)
    .digest("hex");
}

/**
 * Consume one point for a limiter. Auth-critical limiters fail closed when
 * Redis is unavailable; general read limits fail open to keep the app usable.
 */
export async function consumeRateLimit(
  name: LimiterName,
  rawKey: string,
  cost = 1
): Promise<RateLimitResult> {
  const config = CONFIGS[name];
  const key = hashKey(rawKey);
  const limiter = getLimiter(name);

  try {
    const result = await limiter.consume(key, cost);
    return {
      allowed: true,
      limit: config.points,
      remaining: Math.max(0, result.remainingPoints),
      resetSeconds: Math.ceil(result.msBeforeNext / 1000),
      retryAfterSeconds: 0,
    };
  } catch (error) {
    // A rejected promise may be a rate-limit rejection (has msBeforeNext).
    if (error && typeof error === "object" && "msBeforeNext" in error) {
      const msBeforeNext = Number((error as { msBeforeNext: number }).msBeforeNext) || 0;
      return {
        allowed: false,
        limit: config.points,
        remaining: 0,
        resetSeconds: Math.ceil(msBeforeNext / 1000),
        retryAfterSeconds: Math.max(1, Math.ceil(msBeforeNext / 1000)),
      };
    }

    logger.warn("Rate limiter unavailable", { name, failClosed: config.failClosed });
    if (config.failClosed) {
      return {
        allowed: false,
        limit: config.points,
        remaining: 0,
        resetSeconds: 30,
        retryAfterSeconds: 30,
      };
    }
    return {
      allowed: true,
      limit: config.points,
      remaining: config.points,
      resetSeconds: config.duration,
      retryAfterSeconds: 0,
    };
  }
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(result.resetSeconds),
  };
  if (!result.allowed) {
    headers["Retry-After"] = String(result.retryAfterSeconds);
  }
  return headers;
}

export function clientIp(request: Request, trustProxy = getEnv().TRUST_PROXY_HEADERS): string {
  if (!trustProxy) {
    const env = getEnv();
    if (env.NODE_ENV === "development") {
      const hostname = new URL(request.url).hostname.toLowerCase();
      if (hostname === "localhost" || hostname === "127.0.0.1") return "127.0.0.1";
      if (hostname === "[::1]" || hostname === "::1") return "::1";
    }
    return "unknown";
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim();
  if (forwarded && isIP(forwarded)) return forwarded;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && isIP(realIp)) return realIp;

  return "unknown";
}

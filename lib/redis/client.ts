import Redis, { type RedisOptions } from "ioredis";
import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

declare global {
   
  var __redisClients: Record<string, Redis> | undefined;
}

function buildOptions(db: number): RedisOptions {
  const env = getEnv();
  return {
    lazyConnect: true,
    // Queue the first command until the lazy connection is established. Without
    // this, the very first request after boot can fail before the socket is
    // ready (which would incorrectly fail-closed for authentication limits).
    enableOfflineQueue: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 2500,
    commandTimeout: 1500,
    db,
    keyPrefix: undefined,
    ...(env.REDIS_TLS ? { tls: {} } : {}),
  };
}

function createClient(name: string, db: number): Redis {
  const env = getEnv();
  const client = new Redis(env.REDIS_URL, buildOptions(db));

  client.on("error", (error) => {
    logger.warn("Redis connection error", { client: name, message: error.message });
  });
  client.on("connect", () => {
    logger.info("Redis connected", { client: name, db });
  });

  return client;
}

function getClient(name: string, db: number): Redis {
  global.__redisClients ??= {};
  if (!global.__redisClients[name]) {
    global.__redisClients[name] = createClient(name, db);
  }
  const client = global.__redisClients[name];
  if (client.status === "wait") {
    client.connect().catch((error) => {
      logger.warn("Redis connection failed", { client: name, message: error.message });
    });
  }
  return client;
}

/** Cache / session / pubsub client. */
export function getRedis(): Redis {
  return getClient("cache", getEnv().REDIS_DB);
}

/** Rate limit / lock / idempotency client. */
export function getRateLimitRedis(): Redis {
  return getClient("limits", getEnv().REDIS_RATE_LIMIT_DB);
}

/** Prefix all keys with the app prefix to avoid collisions. */
export function redisKey(...parts: string[]): string {
  return [getEnv().REDIS_PREFIX, ...parts].join(":");
}

export async function checkRedisHealth(): Promise<boolean> {
  try {
    const result = await getRedis().ping();
    return result === "PONG";
  } catch {
    return false;
  }
}

export async function closeRedisConnections(): Promise<void> {
  if (!global.__redisClients) return;
  await Promise.allSettled(
    Object.values(global.__redisClients).map((client) => client.quit())
  );
  global.__redisClients = undefined;
}

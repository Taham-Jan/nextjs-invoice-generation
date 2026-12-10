import { getRedis, redisKey } from "@/lib/redis/client";
import { logger } from "@/lib/logger";

/**
 * Versioned cache helpers.
 *
 * Reads the current version key (cheap) then the versioned value key. Writes
 * bump the version, so stale entries can never be served and there is no need
 * for `KEYS` scans or cross-instance flush.
 */

export async function getVersion(scope: string): Promise<number> {
  try {
    const raw = await getRedis().get(redisKey("ver", scope));
    return raw ? Number.parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

export async function bumpVersion(scope: string): Promise<number> {
  try {
    const client = getRedis();
    const next = await client.incr(redisKey("ver", scope));
    await client.set(redisKey("ver", scope), String(next), "EX", 60 * 60 * 24 * 365);
    return next;
  } catch {
    // Cache invalidation is best-effort; the write to Mongo still succeeds.
    return 0;
  }
}

export async function getVersionedJson<T>(scope: string, version: number): Promise<T | null> {
  try {
    const raw = await getRedis().get(redisKey("cache", scope, `v${version}`));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function setVersionedJson<T>(
  scope: string,
  version: number,
  value: T,
  ttlSeconds: number
): Promise<void> {
  try {
    await getRedis().set(
      redisKey("cache", scope, `v${version}`),
      JSON.stringify(value),
      "EX",
      ttlSeconds
    );
  } catch {
    // Cache writes are best-effort.
  }
}

export async function withVersionedCache<T>(options: {
  scope: string;
  ttlSeconds: number;
  load: () => Promise<T>;
  version?: number;
}): Promise<T> {
  const { scope, ttlSeconds, load } = options;
  try {
    const version = options.version ?? (await getVersion(scope));
    const cached = await getVersionedJson<T>(scope, version);
    if (cached !== null) return cached;
    const value = await load();
    await setVersionedJson(scope, version, value, ttlSeconds);
    return value;
  } catch {
    logger.warn("Cache read failed, falling back to source", { scope });
    return load();
  }
}

export async function deleteCacheKey(key: string): Promise<void> {
  try {
    await getRedis().del(redisKey(key));
  } catch {
    // Best effort.
  }
}

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await getRedis().get(redisKey(key));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSetJson<T>(
  key: string,
  value: T,
  ttlSeconds: number
): Promise<void> {
  try {
    await getRedis().set(redisKey(key), JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // Best effort.
  }
}

export async function cacheDelete(keys: string | string[]): Promise<void> {
  try {
    const list = (Array.isArray(keys) ? keys : [keys]).map((key) => redisKey(key));
    if (list.length) await getRedis().del(...list);
  } catch {
    // Best effort.
  }
}

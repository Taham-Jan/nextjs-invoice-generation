import { randomUUID } from "crypto";
import { getRateLimitRedis, redisKey } from "@/lib/redis/client";
import { logger } from "@/lib/logger";

/**
 * Best-effort distributed lock. Correctness for auth operations must still be
 * guaranteed by MongoDB conditional writes; this only reduces contention.
 */
export async function acquireLock(
  name: string,
  ttlMs = 5000
): Promise<{ token: string; release: () => Promise<void> } | null> {
  const token = randomUUID();
  const key = redisKey("lock", name);
  try {
    const result = await getRateLimitRedis().set(key, token, "PX", ttlMs, "NX");
    if (result !== "OK") return null;
  } catch {
    // Redis unavailable: caller may proceed with DB-level guarantees.
    return null;
  }

  return {
    token,
    release: async () => {
      try {
        const value = await getRateLimitRedis().get(key);
        if (value === token) await getRateLimitRedis().del(key);
      } catch {
        // Best effort.
      }
    },
  };
}

export async function withLock<T>(
  name: string,
  fn: () => Promise<T>,
  options: { ttlMs?: number; waitMs?: number; retryMs?: number } = {}
): Promise<T> {
  const { ttlMs = 5000, waitMs = 0, retryMs = 100 } = options;
  const deadline = Date.now() + waitMs;
  let lock = await acquireLock(name, ttlMs);

  while (!lock && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, retryMs));
    lock = await acquireLock(name, ttlMs);
  }

  if (!lock) {
    logger.warn("Lock not acquired, proceeding with DB-level guarantees", { name });
    return fn();
  }

  try {
    return await fn();
  } finally {
    await lock.release();
  }
}

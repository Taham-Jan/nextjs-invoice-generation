import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { getRateLimitRedis, redisKey } from "@/lib/redis/client";
import { ServiceUnavailableError } from "@/lib/errors/api-errors";
import { logger } from "@/lib/logger";

const TTL_SECONDS = 60 * 60 * 24;

export function idempotencyKey(parts: string[]): string {
  return redisKey("idem", createHash("sha256").update(parts.join("|")).digest("hex"));
}

interface StoredResponse {
  status: number;
  body: unknown;
}

/**
 * Execute a handler once per Idempotency-Key. High-value mutations fail closed
 * when Redis is unavailable; Mongo uniqueness constraints remain the final
 * guarantee against duplicates.
 */
export async function runIdempotent(
  rawKey: string,
  execute: () => Promise<NextResponse>
): Promise<{ response: NextResponse; replayed: boolean }> {
  const key = idempotencyKey([rawKey]);

  try {
    const cached = await getRateLimitRedis().get(key);
    if (cached) {
      const stored = JSON.parse(cached) as StoredResponse;
      return {
        response: NextResponse.json(stored.body, {
          status: stored.status,
          headers: { "Idempotent-Replayed": "true" },
        }),
        replayed: true,
      };
    }
  } catch {
    throw new ServiceUnavailableError("Idempotency service unavailable");
  }

  const response = await execute();

  try {
    if (response.headers.get("content-type")?.includes("application/json")) {
      const body = await response.clone().json();
      const stored: StoredResponse = { status: response.status, body };
      await getRateLimitRedis().set(key, JSON.stringify(stored), "EX", TTL_SECONDS);
    }
  } catch (error) {
    logger.warn("Failed to store idempotent response", {
      message: error instanceof Error ? error.message : "unknown",
    });
  }

  return { response, replayed: false };
}

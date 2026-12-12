import { createHash, randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getRateLimitRedis, redisKey } from "@/lib/redis/client";
import { ApiError, ServiceUnavailableError } from "@/lib/errors/api-errors";
import { logger } from "@/lib/logger";

const TTL_SECONDS = 60 * 60 * 24;
const RESERVATION_TTL_MS = 5 * 60 * 1000;
const WAIT_FOR_RESULT_MS = 5 * 1000;
const POLL_INTERVAL_MS = 100;

export function idempotencyKey(parts: string[]): string {
  return redisKey("idem", createHash("sha256").update(parts.join("\0")).digest("hex"));
}

interface PendingRecord {
  state: "pending";
  owner: string;
  fingerprint: string;
}

interface CompletedRecord {
  state: "completed";
  fingerprint: string;
  status: number;
  body: unknown;
}

type IdempotencyRecord = PendingRecord | CompletedRecord;

const STORE_IF_OWNER_SCRIPT = `
  if redis.call('GET', KEYS[1]) == ARGV[1] then
    redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
    return 1
  end
  return 0
`;

const DELETE_IF_OWNER_SCRIPT = `
  if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('DEL', KEYS[1])
  end
  return 0
`;

function parseRecord(raw: string): IdempotencyRecord | null {
  try {
    const value = JSON.parse(raw) as Partial<IdempotencyRecord>;
    if (value.state === "pending" && typeof value.owner === "string" && typeof value.fingerprint === "string") {
      return value as PendingRecord;
    }
    if (
      value.state === "completed" &&
      typeof value.fingerprint === "string" &&
      typeof value.status === "number" &&
      "body" in value
    ) {
      return value as CompletedRecord;
    }
  } catch {
    // A malformed record must not be treated as a successful replay.
  }
  return null;
}

function keyConflict(): ApiError {
  return new ApiError(
    409,
    "This Idempotency-Key was already used with a different request",
    "IDEMPOTENCY_KEY_REUSED"
  );
}

function responseFromRecord(record: CompletedRecord): NextResponse {
  return NextResponse.json(record.body, {
    status: record.status,
    headers: { "Idempotent-Replayed": "true" },
  });
}

async function waitForCompletion(
  key: string,
  fingerprint: string
): Promise<CompletedRecord | null> {
  const deadline = Date.now() + WAIT_FOR_RESULT_MS;
  const redis = getRateLimitRedis();

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const raw = await redis.get(key);
    if (!raw) return null;

    const record = parseRecord(raw);
    if (!record) throw new ServiceUnavailableError("Idempotency record is invalid");
    if (record.fingerprint !== fingerprint) throw keyConflict();
    if (record.state === "completed") return record;
  }

  throw new ApiError(
    409,
    "A request with this Idempotency-Key is still processing. Retry with the same key.",
    "IDEMPOTENCY_IN_PROGRESS",
    { retryAfterSeconds: 1 }
  );
}

/**
 * Reserve an idempotency key before executing a mutation. Concurrent requests
 * with the same key wait for the owner's response instead of running twice.
 */
export async function runIdempotent(
  rawKey: string,
  fingerprint: string,
  execute: () => Promise<NextResponse>
): Promise<{ response: NextResponse; replayed: boolean }> {
  const key = idempotencyKey([rawKey]);
  const owner = randomUUID();
  const pending: PendingRecord = { state: "pending", owner, fingerprint };
  const pendingValue = JSON.stringify(pending);
  const redis = getRateLimitRedis();

  let reservation: "acquired" | "occupied";
  try {
    reservation =
      (await redis.set(key, pendingValue, "PX", RESERVATION_TTL_MS, "NX")) === "OK"
        ? "acquired"
        : "occupied";
  } catch {
    throw new ServiceUnavailableError("Idempotency service unavailable");
  }

  if (reservation === "occupied") {
    let raw: string | null;
    try {
      raw = await redis.get(key);
    } catch {
      throw new ServiceUnavailableError("Idempotency service unavailable");
    }

    // The reservation can expire between SET NX and GET. Retry the claim once.
    if (!raw) return runIdempotent(rawKey, fingerprint, execute);

    const record = parseRecord(raw);
    if (!record) throw new ServiceUnavailableError("Idempotency record is invalid");
    if (record.fingerprint !== fingerprint) throw keyConflict();
    if (record.state === "completed") {
      return { response: responseFromRecord(record), replayed: true };
    }

    const completed = await waitForCompletion(key, fingerprint);
    if (completed) return { response: responseFromRecord(completed), replayed: true };
    return runIdempotent(rawKey, fingerprint, execute);
  }

  let response: NextResponse;
  try {
    response = await execute();
  } catch (error) {
    try {
      await redis.eval(DELETE_IF_OWNER_SCRIPT, 1, key, pendingValue);
    } catch {
      // Keep the reservation until its lease expires; a retry must not race a
      // mutation whose completion is uncertain.
    }
    throw error;
  }

  if (!response.headers.get("content-type")?.includes("application/json")) {
    try {
      await redis.eval(DELETE_IF_OWNER_SCRIPT, 1, key, pendingValue);
    } catch {
      // The short reservation lease safely bounds a failed cleanup.
    }
    return { response, replayed: false };
  }

  try {
    const completed: CompletedRecord = {
      state: "completed",
      fingerprint,
      status: response.status,
      body: await response.clone().json(),
    };
    await redis.eval(
      STORE_IF_OWNER_SCRIPT,
      1,
      key,
      pendingValue,
      JSON.stringify(completed),
      String(TTL_SECONDS)
    );
  } catch (error) {
    // The operation has completed. Preserve its original response; the pending
    // lease prevents a retry from immediately executing it again.
    logger.warn("Failed to persist idempotent response", {
      message: error instanceof Error ? error.message : "unknown",
    });
  }

  return { response, replayed: false };
}

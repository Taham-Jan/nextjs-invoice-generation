import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const { redis, records } = vi.hoisted(() => {
  const records = new Map<string, string>();
  const redis = {
    get: vi.fn(async (key: string) => records.get(key) ?? null),
    set: vi.fn(async (key: string, value: string, ...args: Array<string | number>) => {
      if (args.includes("NX") && records.has(key)) return null;
      records.set(key, value);
      return "OK";
    }),
    eval: vi.fn(async (_script: string, _keyCount: number, key: string, expected: string, value?: string) => {
      if (records.get(key) !== expected) return 0;
      if (value === undefined) {
        records.delete(key);
      } else {
        records.set(key, value);
      }
      return 1;
    }),
  };
  return { redis, records };
});

vi.mock("@/lib/redis/client", () => ({
  getRateLimitRedis: () => redis,
  redisKey: (...parts: string[]) => parts.join(":"),
}));

import { runIdempotent } from "@/lib/api/idempotency";

describe("runIdempotent", () => {
  beforeEach(() => {
    records.clear();
    vi.clearAllMocks();
  });

  it("executes once and replays the stored response", async () => {
    const execute = vi.fn(async () => NextResponse.json({ invoice: "inv_1" }, { status: 201 }));

    const first = await runIdempotent("user:/api/invoices:key-123456", "body-a", execute);
    const second = await runIdempotent("user:/api/invoices:key-123456", "body-a", execute);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.response.status).toBe(201);
    expect(second.response.headers.get("Idempotent-Replayed")).toBe("true");
    await expect(second.response.json()).resolves.toMatchObject({ invoice: "inv_1" });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("rejects reuse of a key with a different request body", async () => {
    const execute = vi.fn(async () => NextResponse.json({ invoice: "inv_1" }, { status: 201 }));
    await runIdempotent("user:/api/invoices:key-123456", "body-a", execute);

    await expect(
      runIdempotent("user:/api/invoices:key-123456", "body-b", execute)
    ).rejects.toMatchObject({ statusCode: 409, code: "IDEMPOTENCY_KEY_REUSED" });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("reserves the key before running concurrent requests", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const execute = vi.fn(async () => {
      await gate;
      return NextResponse.json({ invoice: "inv_1" }, { status: 201 });
    });

    const firstRequest = runIdempotent("user:/api/invoices:key-123456", "body-a", execute);
    await Promise.resolve();
    const secondRequest = runIdempotent("user:/api/invoices:key-123456", "body-a", execute);
    finish();

    const [first, second] = await Promise.all([firstRequest, secondRequest]);
    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("releases the reservation when execution fails", async () => {
    const execute = vi.fn().mockRejectedValueOnce(new Error("database unavailable"));
    await expect(
      runIdempotent("user:/api/invoices:key-123456", "body-a", execute)
    ).rejects.toThrow("database unavailable");

    const retry = await runIdempotent(
      "user:/api/invoices:key-123456",
      "body-a",
      async () => NextResponse.json({ invoice: "inv_1" }, { status: 201 })
    );
    expect(retry.replayed).toBe(false);
  });
});

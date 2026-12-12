import { describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { clientIp } from "@/lib/redis/rate-limit";

describe("clientIp", () => {
  it("does not trust forwarded headers unless proxy trust is enabled", () => {
    const request = new Request("http://localhost", {
      headers: { "x-forwarded-for": "203.0.113.12" },
    });

    expect(clientIp(request, false)).toBe("unknown");
  });

  it("records loopback for local development requests to localhost", () => {
    vi.stubEnv("NODE_ENV", "development");
    resetEnvCache();
    try {
      expect(clientIp(new Request("http://localhost:3000/api/audit"), false)).toBe("127.0.0.1");
    } finally {
      vi.unstubAllEnvs();
      resetEnvCache();
    }
  });

  it("uses the first valid address from a trusted forwarding chain", () => {
    const request = new Request("http://localhost", {
      headers: { "x-forwarded-for": "203.0.113.12, 10.0.0.8" },
    });

    expect(clientIp(request, true)).toBe("203.0.113.12");
  });

  it("falls back to a valid x-real-ip value", () => {
    const request = new Request("http://localhost", {
      headers: { "x-forwarded-for": "unknown", "x-real-ip": "2001:db8::1" },
    });

    expect(clientIp(request, true)).toBe("2001:db8::1");
  });

  it("rejects invalid values instead of recording arbitrary header text", () => {
    const request = new Request("http://localhost", {
      headers: { "x-forwarded-for": "not-an-ip", "x-real-ip": "also-not-an-ip" },
    });

    expect(clientIp(request, true)).toBe("unknown");
  });
});

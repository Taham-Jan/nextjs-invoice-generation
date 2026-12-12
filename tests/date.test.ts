import { describe, expect, it } from "vitest";
import { endOfDayUtc, formatDate, isValidDate, parseDate, parseDateInput } from "@/lib/utils/date";
import { PLATFORM_DEFAULTS } from "@/lib/config/settings";
import { formatDateForSettings } from "@/lib/utils/format";

describe("parseDateInput", () => {
  it("parses DD/MM/YYYY as a UTC calendar date", () => {
    const date = parseDateInput("12/12/2026");
    expect(date.toISOString()).toBe("2026-12-12T00:00:00.000Z");
  });

  it("parses ISO date-only input as the same calendar day", () => {
    const date = parseDateInput("2026-12-12");
    expect(date.toISOString()).toBe("2026-12-12T00:00:00.000Z");
  });

  it("rejects impossible calendar dates instead of rolling them over", () => {
    expect(isValidDate(parseDateInput("31/02/2026"))).toBe(false);
    expect(isValidDate(parseDateInput("2026-02-30"))).toBe(false);
  });

  it("rejects malformed dates", () => {
    expect(isValidDate(parseDateInput("not-a-date"))).toBe(false);
    expect(isValidDate(parseDate("12-12-2026", "YYYY-MM-DD"))).toBe(false);
  });

  it("accepts leap days", () => {
    expect(parseDateInput("29/02/2028").toISOString()).toBe("2028-02-29T00:00:00.000Z");
  });
});

describe("formatDate", () => {
  it("formats using UTC so the calendar day never shifts", () => {
    const date = new Date("2026-01-01T00:00:00.000Z");
    expect(formatDate(date)).toBe("01/01/2026");
    expect(formatDate(date, "YYYY-MM-DD")).toBe("2026-01-01");
  });
});

describe("formatDateForSettings", () => {
  it("formats timestamps in the configured timezone consistently", () => {
    const timestamp = "2026-01-01T22:30:00.000Z";
    expect(formatDateForSettings(timestamp, PLATFORM_DEFAULTS.regional)).toBe("02/01/2026");
  });

  it("uses the configured date order", () => {
    const regional = { ...PLATFORM_DEFAULTS.regional, dateFormat: "YYYY-MM-DD" as const };
    expect(formatDateForSettings("2026-01-01T22:30:00.000Z", regional)).toBe("2026-01-02");
  });
});

describe("endOfDayUtc", () => {
  it("extends a date-only value to the end of the UTC day", () => {
    const date = parseDateInput("2026-03-01");
    expect(endOfDayUtc(date).toISOString()).toBe("2026-03-01T23:59:59.999Z");
  });
});

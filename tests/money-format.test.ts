import { describe, expect, it } from "vitest";
import { convertAmountToWords, roundToDecimals } from "@/lib/utils/currency";

describe("roundToDecimals", () => {
  it("rounds half-cent values up", () => {
    expect(roundToDecimals(1.005)).toBe(1.01);
    expect(roundToDecimals(2.675)).toBe(2.68);
    expect(roundToDecimals(0.615)).toBe(0.62);
  });

  it("rounds half-cent values away from zero for negatives", () => {
    expect(roundToDecimals(-1.005)).toBe(-1.01);
  });

  it("supports other precisions", () => {
    expect(roundToDecimals(1.2345, 3)).toBe(1.235);
    expect(roundToDecimals(1.5, 0)).toBe(2);
  });

  it("leaves non-finite values untouched", () => {
    expect(roundToDecimals(Number.NaN)).toBeNaN();
    expect(roundToDecimals(Number.POSITIVE_INFINITY)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("convertAmountToWords", () => {
  it("never emits 100 minor units", () => {
    expect(convertAmountToWords(1.999)).toBe("Two Rupees");
  });

  it("renders whole and fractional parts", () => {
    expect(convertAmountToWords(1234.56)).toBe(
      "One thousand, two hundred thirty-four Rupees and Fifty-six Paisa"
    );
  });

  it("renders zero when the amount rounds to zero", () => {
    expect(convertAmountToWords(0)).toBe("Zero Rupees");
    expect(convertAmountToWords(0.004)).toBe("Zero Rupees");
  });

  it("supports custom currency unit names", () => {
    expect(convertAmountToWords(10, "Dollars", "Cents")).toBe("Ten Dollars");
  });
});

import { describe, expect, it } from "vitest";
import { calculateInvoiceTotals, calculateLineItem } from "@/lib/services/calculation-service";

describe("calculateLineItem", () => {
  it("computes tax-exclusive and tax-inclusive values", () => {
    const result = calculateLineItem(2, 100, 17);
    expect(result.valueExcludingTax).toBe(200);
    expect(result.salesTax).toBe(34);
    expect(result.valueIncludingTax).toBe(234);
  });

  it("rounds to two decimals", () => {
    const result = calculateLineItem(3, 33.333, 7.5);
    expect(result.valueExcludingTax).toBe(100);
    expect(result.salesTax).toBe(7.5);
    expect(result.valueIncludingTax).toBe(107.5);
  });

  it("handles zero tax", () => {
    expect(calculateLineItem(1, 50, 0)).toEqual({
      valueExcludingTax: 50,
      salesTax: 0,
      valueIncludingTax: 50,
    });
  });

  it("keeps net + tax equal to the line total at 2dp", () => {
    const result = calculateLineItem(7, 19.995, 17);
    expect(result.valueExcludingTax + result.salesTax).toBeCloseTo(result.valueIncludingTax, 10);
    expect(result.valueExcludingTax).toBe(139.97);
    expect(result.salesTax).toBe(23.79);
    expect(result.valueIncludingTax).toBe(163.76);
  });

  it("rounds half-cent values up, not down", () => {
    const result = calculateLineItem(1, 1.005, 0);
    expect(result.valueExcludingTax).toBe(1.01);
    expect(result.valueIncludingTax).toBe(1.01);
  });
});

describe("calculateInvoiceTotals", () => {
  it("sums line items without floating point drift", () => {
    const totals = calculateInvoiceTotals([
      { valueExcludingTax: 0.1, salesTax: 0.01, valueIncludingTax: 0.11 },
      { valueExcludingTax: 0.2, salesTax: 0.02, valueIncludingTax: 0.22 },
    ]);
    expect(totals.subtotal).toBe(0.3);
    expect(totals.totalSalesTax).toBe(0.03);
    expect(totals.grandTotal).toBe(0.33);
  });

  it("returns zeros for an empty invoice", () => {
    expect(calculateInvoiceTotals([])).toEqual({
      subtotal: 0,
      totalSalesTax: 0,
      grandTotal: 0,
    });
  });
});

describe("invoice calculation golden cases", () => {
  it("matches independently calculated totals across two tax rates", () => {
    const standardRate = calculateLineItem(3, 19.99, 18);
    const reducedRate = calculateLineItem(2, 8.37, 5);

    expect(standardRate).toEqual({
      valueExcludingTax: 59.97,
      salesTax: 10.79,
      valueIncludingTax: 70.76,
    });
    expect(reducedRate).toEqual({
      valueExcludingTax: 16.74,
      salesTax: 0.84,
      valueIncludingTax: 17.58,
    });
    expect(calculateInvoiceTotals([standardRate, reducedRate])).toEqual({
      subtotal: 76.71,
      totalSalesTax: 11.63,
      grandTotal: 88.34,
    });
  });

  it("rounds a half-cent tax amount before deriving the line total", () => {
    expect(calculateLineItem(1, 0.1, 5)).toEqual({
      valueExcludingTax: 0.1,
      salesTax: 0.01,
      valueIncludingTax: 0.11,
    });
  });

  it("keeps the app's supported monetary precision at two decimals", () => {
    const lines = [
      calculateLineItem(7, 0.29, 0),
      calculateLineItem(11, 1.13, 0),
      calculateLineItem(3, 12.34, 0),
    ];

    expect(lines.map((line) => line.valueExcludingTax)).toEqual([2.03, 12.43, 37.02]);
    expect(calculateInvoiceTotals(lines)).toEqual({
      subtotal: 51.48,
      totalSalesTax: 0,
      grandTotal: 51.48,
    });
  });
});

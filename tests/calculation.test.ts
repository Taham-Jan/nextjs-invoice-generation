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

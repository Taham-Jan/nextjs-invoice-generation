import { roundToDecimals, formatCurrency, formatCurrencyWithCommas } from "@/lib/utils/currency";

export interface LineItemCalculation {
  valueExcludingTax: number;
  salesTax: number;
  valueIncludingTax: number;
}

export interface InvoiceTotals {
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
}

export function calculateLineItem(
  quantity: number,
  rate: number,
  gstPercent: number
): LineItemCalculation {
  const valueExcludingTax = quantity * rate;
  const salesTax = valueExcludingTax * (gstPercent / 100);
  const valueIncludingTax = valueExcludingTax + salesTax;

  return {
    valueExcludingTax: roundToDecimals(valueExcludingTax),
    salesTax: roundToDecimals(salesTax),
    valueIncludingTax: roundToDecimals(valueIncludingTax),
  };
}

export function calculateInvoiceTotals(
  lineItems: Array<{
    valueExcludingTax: number;
    salesTax: number;
    valueIncludingTax: number;
  }>
): InvoiceTotals {
  const subtotal = lineItems.reduce((sum, item) => sum + item.valueExcludingTax, 0);
  const totalSalesTax = lineItems.reduce((sum, item) => sum + item.salesTax, 0);
  const grandTotal = subtotal + totalSalesTax;

  return {
    subtotal: roundToDecimals(subtotal),
    totalSalesTax: roundToDecimals(totalSalesTax),
    grandTotal: roundToDecimals(grandTotal),
  };
}

export { formatCurrency, formatCurrencyWithCommas as formatNumberWithCommas };

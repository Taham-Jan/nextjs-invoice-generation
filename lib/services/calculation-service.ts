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
  // Round the net line amount first, then derive tax from it. This keeps
  // `valueExcludingTax + salesTax === valueIncludingTax` exactly at 2dp,
  // which is what printed invoices and stored totals must satisfy.
  const valueExcludingTax = roundToDecimals(quantity * rate);
  const salesTax = roundToDecimals(valueExcludingTax * (gstPercent / 100));

  return {
    valueExcludingTax,
    salesTax,
    valueIncludingTax: roundToDecimals(valueExcludingTax + salesTax),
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

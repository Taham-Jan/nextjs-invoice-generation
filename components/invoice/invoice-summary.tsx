"use client";

import { useMemo } from "react";
import { UseFormReturn } from "react-hook-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useProducts } from "@/lib/hooks/use-products";
import {
  calculateLineItem,
  calculateInvoiceTotals,
  formatNumberWithCommas,
} from "@/lib/services/calculation-service";
import { CreateInvoiceInput } from "@/types/invoice";

/**
 * Props for the InvoiceSummary component
 */
export interface InvoiceSummaryProps {
  /** React Hook Form instance for the invoice form */
  form: UseFormReturn<CreateInvoiceInput>;
}

/**
 * Invoice summary component
 * 
 * Displays calculated totals for the invoice including:
 * - Subtotal (sum of all values excluding tax)
 * - Total Sales Tax (sum of all GST amounts)
 * - Grand Total (subtotal + total sales tax)
 * 
 * Calculations update in real-time as line items change.
 * 
 * @component
 * @example
 * ```tsx
 * <InvoiceSummary form={form} />
 * ```
 */
export function InvoiceSummary({ form }: InvoiceSummaryProps) {
  const { data: products } = useProducts({ active: "true" });
  const lineItems = form.watch("lineItems");

  // Calculate all line item values and totals
  const totals = useMemo(() => {
    if (!products || !lineItems || lineItems.length === 0) {
      return {
        subtotal: 0,
        totalSalesTax: 0,
        grandTotal: 0,
        lineItemCount: 0,
      };
    }

    // Calculate each line item
    const calculatedLineItems = lineItems
      .map((item) => {
        const product = products.find((p) => p._id === item.productId);
        if (!product || !item.quantity || item.quantity <= 0) {
          return null;
        }

        return calculateLineItem(
          item.quantity,
          product.rate,
          product.gstPercent
        );
      })
      .filter((item) => item !== null);

    // Calculate invoice totals
    const invoiceTotals = calculateInvoiceTotals(calculatedLineItems);

    return {
      ...invoiceTotals,
      lineItemCount: calculatedLineItems.length,
    };
  }, [products, lineItems]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invoice Summary</CardTitle>
        <CardDescription>
          {totals.lineItemCount} {totals.lineItemCount === 1 ? "item" : "items"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-medium">
              Rs. {formatNumberWithCommas(totals.subtotal)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Sales Tax (GST)</span>
            <span className="font-medium">
              Rs. {formatNumberWithCommas(totals.totalSalesTax)}
            </span>
          </div>
        </div>

        <Separator />

        <div className="flex justify-between">
          <span className="text-lg font-semibold">Grand Total</span>
          <span className="text-lg font-bold text-primary">
            Rs. {formatNumberWithCommas(totals.grandTotal)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

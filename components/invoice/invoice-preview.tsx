"use client";

import { useMemo } from "react";
import { Edit, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useCompany } from "@/lib/hooks/use-companies";
import { useProducts } from "@/lib/hooks/use-products";
import {
  calculateLineItem,
  calculateInvoiceTotals,
  formatNumberWithCommas,
} from "@/lib/services/calculation-service";
import { CreateInvoiceInput } from "@/types/invoice";

/**
 * Props for the InvoicePreview component
 */
export interface InvoicePreviewProps {
  /** Invoice form data to preview */
  data: CreateInvoiceInput;
  /** Whether the preview dialog is open */
  open: boolean;
  /** Callback to control dialog open state */
  onOpenChange: (open: boolean) => void;
  /** Callback fired when user confirms and wants to generate invoice */
  onConfirm: () => void;
  /** Callback fired when user wants to edit the invoice */
  onEdit: () => void;
  /** Whether the invoice is currently being submitted */
  isSubmitting?: boolean;
}

/**
 * Invoice preview component
 * 
 * Displays a formatted preview of the invoice before generation.
 * Shows all invoice details including company info, line items with calculations,
 * and totals. Provides Edit and Confirm buttons for user action.
 * 
 * Uses a modal dialog on desktop and full-screen view on mobile.
 * 
 * @component
 * @example
 * ```tsx
 * <InvoicePreview
 *   data={formData}
 *   open={showPreview}
 *   onOpenChange={setShowPreview}
 *   onConfirm={handleSubmit}
 *   onEdit={() => setShowPreview(false)}
 *   isSubmitting={isLoading}
 * />
 * ```
 */
export function InvoicePreview({
  data,
  open,
  onOpenChange,
  onConfirm,
  onEdit,
  isSubmitting = false,
}: InvoicePreviewProps) {
  const { data: company } = useCompany(data.companyId);
  const { data: products } = useProducts({ active: "true" });

  // Calculate line items with product details
  const lineItemsWithDetails = useMemo(() => {
    if (!products || !data.lineItems) return [];

    return data.lineItems
      .map((item, index) => {
        const product = products.find((p) => p._id === item.productId);
        if (!product || !item.quantity || item.quantity <= 0) {
          return null;
        }

        const calculations = calculateLineItem(
          item.quantity,
          product.rate,
          product.gstPercent
        );

        return {
          srNo: index + 1,
          productName: product.name,
          description: product.description || product.name,
          quantity: item.quantity,
          rate: product.rate,
          gstPercent: product.gstPercent,
          ...calculations,
        };
      })
      .filter((item) => item !== null);
  }, [products, data.lineItems]);

  // Calculate totals
  const totals = useMemo(() => {
    if (lineItemsWithDetails.length === 0) {
      return {
        subtotal: 0,
        totalSalesTax: 0,
        grandTotal: 0,
      };
    }

    return calculateInvoiceTotals(lineItemsWithDetails);
  }, [lineItemsWithDetails]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto sm:max-h-[90vh] h-full sm:h-auto w-full sm:w-auto">
        <DialogHeader>
          <DialogTitle>Invoice Preview</DialogTitle>
          <DialogDescription>
            Review the invoice details before generating the document
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Company Information */}
          {company && (
            <div className="space-y-2">
              <h3 className="font-semibold text-lg">Bill To:</h3>
              <div className="text-sm space-y-1">
                <p className="font-medium">{company.name}</p>
                <p className="text-muted-foreground">{company.address}</p>
                <p className="text-muted-foreground">
                  Sales Tax Reg. No: {company.salesTaxRegistrationNo}
                </p>
                <p className="text-muted-foreground">NTN: {company.ntn}</p>
              </div>
            </div>
          )}

          <Separator />

          {/* Invoice Details */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Invoice Date:</span>
              <span className="ml-2 font-medium">{data.invoiceDate}</span>
            </div>
          </div>

          <Separator />

          {/* Line Items Table */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Items</h3>
            
            {/* Desktop Table View */}
            <div className="hidden md:block border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-3 font-medium">Sr.</th>
                    <th className="text-left p-3 font-medium">Description</th>
                    <th className="text-right p-3 font-medium">Qty</th>
                    <th className="text-right p-3 font-medium">Rate</th>
                    <th className="text-right p-3 font-medium">GST %</th>
                    <th className="text-right p-3 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItemsWithDetails.map((item, index) => (
                    <tr
                      key={index}
                      className="border-t hover:bg-muted/50 transition-colors"
                    >
                      <td className="p-3">{item.srNo}</td>
                      <td className="p-3">
                        <div>
                          <p className="font-medium">{item.productName}</p>
                          {item.description !== item.productName && (
                            <p className="text-xs text-muted-foreground">
                              {item.description}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right">{item.quantity}</td>
                      <td className="p-3 text-right">
                        {formatNumberWithCommas(item.rate)}
                      </td>
                      <td className="p-3 text-right">{item.gstPercent}%</td>
                      <td className="p-3 text-right font-medium">
                        {formatNumberWithCommas(item.valueIncludingTax)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-3">
              {lineItemsWithDetails.map((item, index) => (
                <div
                  key={index}
                  className="border rounded-lg p-4 space-y-2 bg-card"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{item.productName}</p>
                      {item.description !== item.productName && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {item.description}
                        </p>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground ml-2">
                      #{item.srNo}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-muted-foreground">Qty:</span>
                      <span className="ml-1 font-medium">{item.quantity}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Rate:</span>
                      <span className="ml-1 font-medium">
                        {formatNumberWithCommas(item.rate)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">GST:</span>
                      <span className="ml-1 font-medium">{item.gstPercent}%</span>
                    </div>
                    <div className="text-right">
                      <span className="text-muted-foreground">Amount:</span>
                      <span className="ml-1 font-semibold text-primary">
                        Rs. {formatNumberWithCommas(item.valueIncludingTax)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Totals */}
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal:</span>
              <span className="font-medium">
                Rs. {formatNumberWithCommas(totals.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Sales Tax (GST):</span>
              <span className="font-medium">
                Rs. {formatNumberWithCommas(totals.totalSalesTax)}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between text-lg">
              <span className="font-semibold">Grand Total:</span>
              <span className="font-bold text-primary">
                Rs. {formatNumberWithCommas(totals.grandTotal)}
              </span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={onEdit}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            <Check className="h-4 w-4 mr-2" />
            {isSubmitting ? "Creating..." : "Confirm & Generate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

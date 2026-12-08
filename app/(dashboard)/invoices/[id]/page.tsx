"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useInvoice, useDownloadInvoice } from "@/lib/hooks/use-invoices";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Invoice detail page component
 * Displays full invoice details with download functionality
 */
export default function InvoiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const invoiceId = params.id as string;

  // Fetch invoice data
  const { data: invoice, isLoading, error } = useInvoice(invoiceId);

  // Download invoice mutation
  const downloadMutation = useDownloadInvoice();

  const handleDownload = async (format: "pdf" | "docx") => {
    if (!invoice) return;

    try {
      await downloadMutation.mutateAsync({ id: invoice._id, format });
      toast({
        title: "Success",
        description: `Invoice #${invoice.invoiceNumber} ${format.toUpperCase()} downloaded successfully`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to download invoice",
        variant: "destructive",
      });
    }
  };

  const handleBack = () => {
    router.push("/invoices");
  };

  if (error) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={handleBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Invoices
        </Button>
        <div className="rounded-lg border border-destructive bg-destructive/10 p-8 text-center">
          <p className="text-destructive">Failed to load invoice. Please try again.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={handleBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Invoices
        </Button>
        <Card>
          <CardHeader>
            <Skeleton className="h-8 w-50" />
            <Skeleton className="h-4 w-75" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" onClick={handleBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Invoices
        </Button>
        <div className="rounded-lg border p-8 text-center">
          <p className="text-muted-foreground">Invoice not found.</p>
        </div>
      </div>
    );
  }

  const invoiceDate = new Date(invoice.invoiceDate);
  const createdDate = new Date(invoice.createdAt);

  return (
    <div className="space-y-6">
      {/* Header with back button and download */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={handleBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Invoices
        </Button>
        <div className="flex gap-2">
          <Button onClick={() => handleDownload("pdf")} disabled={downloadMutation.isPending}>
            <Download className="mr-2 h-4 w-4" />
            {downloadMutation.isPending ? "Preparing..." : "Download PDF"}
          </Button>
          <Button
            variant="outline"
            onClick={() => handleDownload("docx")}
            disabled={downloadMutation.isPending}
            aria-label="Download Word document"
          >
            <FileText className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Invoice Details Card */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-2xl">Invoice #{invoice.invoiceNumber}</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Created on{" "}
                {createdDate.toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <FileText className="h-5 w-5" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Invoice Date and Company Info */}
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-semibold mb-2">Invoice Date</h3>
              <p className="text-muted-foreground">
                {invoiceDate.toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Bill To</h3>
              <div className="space-y-1 text-muted-foreground">
                <p className="font-medium text-foreground">{invoice.companySnapshot.name}</p>
                <p className="text-sm">{invoice.companySnapshot.address}</p>
                <p className="text-sm">STR No: {invoice.companySnapshot.salesTaxRegistrationNo}</p>
                <p className="text-sm">NTN: {invoice.companySnapshot.ntn}</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Line Items */}
          <div>
            <h3 className="font-semibold mb-4">Line Items</h3>
            <div className="rounded-md border">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="p-3 text-left text-sm font-medium">Sr.</th>
                      <th className="p-3 text-left text-sm font-medium">Description</th>
                      <th className="p-3 text-right text-sm font-medium">Qty</th>
                      <th className="p-3 text-right text-sm font-medium">Rate</th>
                      <th className="p-3 text-right text-sm font-medium">GST %</th>
                      <th className="p-3 text-right text-sm font-medium">Value (Ex. Tax)</th>
                      <th className="p-3 text-right text-sm font-medium">Sales Tax</th>
                      <th className="p-3 text-right text-sm font-medium">Value (Inc. Tax)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.lineItems.map((item) => (
                      <tr key={item.srNo} className="border-b last:border-0">
                        <td className="p-3 text-sm">{item.srNo}</td>
                        <td className="p-3 text-sm">{item.description}</td>
                        <td className="p-3 text-right text-sm">{item.quantity}</td>
                        <td className="p-3 text-right text-sm">
                          Rs.{" "}
                          {item.rate.toLocaleString("en-PK", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="p-3 text-right text-sm">{item.gstPercent}%</td>
                        <td className="p-3 text-right text-sm">
                          Rs.{" "}
                          {item.valueExcludingTax.toLocaleString("en-PK", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="p-3 text-right text-sm">
                          Rs.{" "}
                          {item.salesTax.toLocaleString("en-PK", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="p-3 text-right text-sm font-medium">
                          Rs.{" "}
                          {item.valueIncludingTax.toLocaleString("en-PK", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <Separator />

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full max-w-sm space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal:</span>
                <span className="font-medium">
                  Rs.{" "}
                  {invoice.subtotal.toLocaleString("en-PK", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total Sales Tax:</span>
                <span className="font-medium">
                  Rs.{" "}
                  {invoice.totalSalesTax.toLocaleString("en-PK", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Grand Total:</span>
                <span>
                  Rs.{" "}
                  {invoice.grandTotal.toLocaleString("en-PK", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="text-sm text-muted-foreground italic">
                {invoice.grandTotalInWords}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

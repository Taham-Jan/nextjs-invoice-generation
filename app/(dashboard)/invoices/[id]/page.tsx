"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, FileText, Printer } from "lucide-react";
import { useInvoice } from "@/lib/hooks/use-invoices";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const formatAmount = (amount: number) =>
  amount.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: invoice, isLoading, error } = useInvoice(id);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="space-y-4">
        <p className="text-destructive">Unable to load this invoice.</p>
        <Button variant="outline" onClick={() => router.push("/invoices")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to invoices
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" onClick={() => router.push("/invoices")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to invoices
        </Button>
        <Button onClick={() => router.push(`/invoices/${invoice._id}/print`)}>
          <Printer className="mr-2 h-4 w-4" />
          Print / Save as PDF
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <CardTitle>Invoice #{invoice.invoiceNumber}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="grid gap-8 md:grid-cols-2">
          <section>
            <h2 className="mb-2 text-sm font-semibold">Bill to</h2>
            <p>{invoice.companySnapshot.name}</p>
            <p className="text-sm text-muted-foreground">{invoice.companySnapshot.address}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {new Date(invoice.invoiceDate).toLocaleDateString("en-GB")}
            </p>
          </section>
          <section className="space-y-2">
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-muted-foreground">Line items</span>
              <span>{invoice.lineItems.length}</span>
            </div>
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span>Rs. {formatAmount(invoice.subtotal)}</span>
            </div>
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-muted-foreground">Sales tax</span>
              <span>Rs. {formatAmount(invoice.totalSalesTax)}</span>
            </div>
            <div className="flex justify-between gap-4 border-t pt-3 font-semibold">
              <span>Grand total</span>
              <span>Rs. {formatAmount(invoice.grandTotal)}</span>
            </div>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}

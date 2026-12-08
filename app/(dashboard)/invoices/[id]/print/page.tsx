"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useInvoice } from "@/lib/hooks/use-invoices";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const formatAmount = (amount: number) =>
  amount.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

export default function InvoicePrintPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: invoice, isLoading, error } = useInvoice(id);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-8">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="p-8 text-center">
        <p className="text-destructive">Unable to load this invoice.</p>
        <Button className="mt-4" onClick={() => router.push(`/invoices/${id}`)}>
          Return to invoice
        </Button>
      </div>
    );
  }

  return (
    <div className="invoice-print-root fixed inset-0 z-[60] min-w-0 overflow-auto bg-muted p-6">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between">
        <Button variant="ghost" asChild>
          <Link href={`/invoices/${id}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to invoice
          </Link>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" />
          Print / Save as PDF
        </Button>
      </div>

      <article className="invoice-paper mx-auto min-h-[297mm] w-[210mm] border border-border bg-white p-[14mm] text-slate-900 shadow-sm">
        <header className="invoice-brand flex items-start justify-between gap-8 border-b-2 border-slate-900 pb-5">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Tax invoice
            </p>
            <h1 className="mb-2 text-2xl font-bold tracking-normal text-slate-950">
              CHEM EXPERT INDUSTRIES
            </h1>
            <p className="max-w-[100mm] text-xs leading-5 text-slate-600">
              Office no. 215, 2nd Floor Panorama center, Fatima Jinnah Road, Saddar, Karachi
            </p>
            <p className="mt-1 text-xs text-slate-600">chemexpertindustry92@gmail.com</p>
          </div>
          <dl className="grid min-w-[52mm] grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
            <dt className="text-slate-500">Invoice</dt>
            <dd className="text-right font-semibold">#{invoice.invoiceNumber}</dd>
            <dt className="text-slate-500">Date</dt>
            <dd className="text-right font-medium">{formatDate(invoice.invoiceDate)}</dd>
            <dt className="text-slate-500">Sales tax reg.</dt>
            <dd className="text-right font-medium">32-77-8762-917-79</dd>
            <dt className="text-slate-500">NTN</dt>
            <dd className="text-right font-medium">9361436-5</dd>
          </dl>
        </header>

        <section className="invoice-keep mt-7 grid grid-cols-2 gap-8">
          <div>
            <h2 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Bill to
            </h2>
            <p className="text-sm font-semibold text-slate-950">{invoice.companySnapshot.name}</p>
            <p className="mt-1 whitespace-pre-line text-xs leading-5 text-slate-600">
              {invoice.companySnapshot.address}
            </p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-2 text-xs">
            <dt className="text-slate-500">Sales tax reg.</dt>
            <dd className="text-right font-medium">
              {invoice.companySnapshot.salesTaxRegistrationNo}
            </dd>
            <dt className="text-slate-500">NTN</dt>
            <dd className="text-right font-medium">{invoice.companySnapshot.ntn}</dd>
          </dl>
        </section>

        <table className="invoice-table mt-8 w-full table-fixed border-collapse text-xs">
          <colgroup>
            <col className="w-[8%]" />
            <col className="w-[36%]" />
            <col className="w-[9%]" />
            <col className="w-[13%]" />
            <col className="w-[9%]" />
            <col className="w-[13%]" />
            <col className="w-[12%]" />
          </colgroup>
          <thead>
            <tr className="border-y border-slate-300 bg-slate-100 text-[9px] uppercase tracking-wide text-slate-600">
              <th className="px-2 py-3 text-left font-semibold">No.</th>
              <th className="px-2 py-3 text-left font-semibold">Description</th>
              <th className="px-2 py-3 text-right font-semibold">Qty</th>
              <th className="px-2 py-3 text-right font-semibold">Rate</th>
              <th className="px-2 py-3 text-right font-semibold">GST</th>
              <th className="px-2 py-3 text-right font-semibold">Tax</th>
              <th className="px-2 py-3 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lineItems.map((item) => (
              <tr key={item.srNo} className="invoice-keep border-b border-slate-200 align-top">
                <td className="px-2 py-3 text-slate-500">{item.srNo}</td>
                <td className="whitespace-pre-line px-2 py-3 font-medium text-slate-800">
                  {item.description}
                </td>
                <td className="px-2 py-3 text-right tabular-nums">{item.quantity}</td>
                <td className="px-2 py-3 text-right tabular-nums">{formatAmount(item.rate)}</td>
                <td className="px-2 py-3 text-right tabular-nums">{item.gstPercent}%</td>
                <td className="px-2 py-3 text-right tabular-nums">{formatAmount(item.salesTax)}</td>
                <td className="px-2 py-3 text-right font-medium tabular-nums">
                  {formatAmount(item.valueIncludingTax)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="invoice-keep ml-auto mt-7 w-full max-w-[85mm]">
          <dl className="space-y-3 text-xs">
            <div className="flex justify-between gap-6">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="tabular-nums">Rs. {formatAmount(invoice.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-6">
              <dt className="text-slate-500">Sales tax</dt>
              <dd className="tabular-nums">Rs. {formatAmount(invoice.totalSalesTax)}</dd>
            </div>
            <div className="flex justify-between gap-6 border-t border-slate-900 pt-3 text-sm font-bold text-slate-950">
              <dt>Grand total</dt>
              <dd className="tabular-nums">Rs. {formatAmount(invoice.grandTotal)}</dd>
            </div>
          </dl>
        </section>

        <section className="invoice-keep mt-7 border-t border-slate-200 pt-4">
          <h2 className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
            Amount in words
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-800">{invoice.grandTotalInWords}</p>
        </section>

        <footer className="invoice-keep mt-16 flex items-end justify-between gap-8">
          <div className="w-[65mm] border-t border-slate-400 pt-2 text-xs text-slate-600">
            Authorized signature
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            Thank you for your business
          </p>
        </footer>
      </article>
    </div>
  );
}

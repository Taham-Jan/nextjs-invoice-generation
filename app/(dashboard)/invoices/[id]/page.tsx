"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban, FileText, Printer } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Field, FormError } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { EmptyState } from "@/components/shared/empty-state";
import { useSession } from "@/components/providers/session-provider";
import { useFormat } from "@/lib/hooks/use-format";
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { InvoiceDto } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { can, session } = useSession();
  const { moneyWithSymbol, date } = useFormat();
  const { toast } = useToast();

  const [voidOpen, setVoidOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [voidError, setVoidError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["invoice", params.id],
    queryFn: () =>
      apiClient.get<{ invoice: InvoiceDto }>(`/invoices/${params.id}`).then((r) => r.invoice),
    enabled: Boolean(params.id),
  });

  const voidMutation = useMutation({
    mutationFn: (payload: { reason: string }) =>
      apiClient.post<{ invoice: InvoiceDto }>(`/invoices/${params.id}/void`, payload),
    onSuccess: (result) => {
      toast({ title: "Invoice voided", description: result.invoice.formattedNumber });
      setVoidOpen(false);
      setReason("");
      void queryClient.invalidateQueries({ queryKey: ["invoice", params.id] });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (error) =>
      setVoidError(error instanceof ApiClientError ? error.message : "Could not void invoice."),
  });

  if (query.isLoading) return <LoadingScreen label="Loading invoice" />;

  if (query.isError || !query.data) {
    return (
      <EmptyState
        icon={FileText}
        title="Invoice not found"
        description="It may have been removed, belongs to another workspace, or the link is invalid."
        action={
          <Button asChild variant="outline">
            <Link href="/invoices">Back to invoices</Link>
          </Button>
        }
      />
    );
  }

  const invoice = query.data;
  const customEntries = Object.entries(invoice.customFields ?? {}).filter(
    ([, value]) => value !== "" && value !== null && value !== undefined
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Invoice"
        title={invoice.formattedNumber}
        description={`Issued ${date(invoice.invoiceDate)}${invoice.dueDate ? ` · due ${date(invoice.dueDate)}` : ""}`}
        actions={
          <>
            <StatusBadge status={invoice.status} />
            <Button asChild variant="outline">
              <Link href={`/invoices/${invoice._id}/print`} target="_blank">
                <Printer className="mr-2 h-4 w-4" />
                Print
              </Link>
            </Button>
            {can("invoice:void") && invoice.status === "issued" ? (
              <Button variant="outline" onClick={() => setVoidOpen(true)}>
                <Ban className="mr-2 h-4 w-4" />
                Void
              </Button>
            ) : null}
            <Button asChild variant="ghost">
              <Link href="/invoices">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Link>
            </Button>
          </>
        }
      />

      {invoice.status === "void" ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          <strong className="font-semibold">Voided {invoice.voidedAt ? date(invoice.voidedAt) : ""}.</strong>{" "}
          {invoice.voidReason}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          <section className="rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Billed to
                </p>
                <p className="mt-1 text-base font-semibold">{invoice.customerSnapshot.name}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                  {invoice.customerSnapshot.address}
                </p>
              </div>
              <div className="text-sm text-muted-foreground lg:text-right">
                <p>{invoice.customerSnapshot.email || "—"}</p>
                <p>{invoice.customerSnapshot.phone || "—"}</p>
                <p className="mt-2">
                  {session?.tax.registrationLabel ?? "Tax reg."}:{" "}
                  {invoice.customerSnapshot.salesTaxRegistrationNo || "—"}
                </p>
                <p>
                  {session?.tax.secondaryIdLabel ?? "NTN"}: {invoice.customerSnapshot.ntn || "—"}
                </p>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="px-4 py-3 text-left font-semibold">#</th>
                    <th className="px-4 py-3 text-left font-semibold">Description</th>
                    <th className="px-4 py-3 text-right font-semibold">Qty</th>
                    <th className="px-4 py-3 text-right font-semibold">Rate</th>
                    <th className="px-4 py-3 text-right font-semibold">Tax</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.lineItems.map((item) => (
                    <tr key={item.srNo} className="border-b last:border-0">
                      <td className="px-4 py-3 text-muted-foreground">{item.srNo}</td>
                      <td className="px-4 py-3">{item.description}</td>
                      <td className="px-4 py-3 text-right mono-numeric">{item.quantity}</td>
                      <td className="px-4 py-3 text-right mono-numeric">
                        {moneyWithSymbol(item.rate)}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground mono-numeric">
                        {item.gstPercent}%
                      </td>
                      <td className="px-4 py-3 text-right font-medium mono-numeric">
                        {moneyWithSymbol(item.valueIncludingTax)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {invoice.notes || invoice.terms || customEntries.length > 0 ? (
            <section className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
              {invoice.notes ? (
                <div>
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Notes
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm">{invoice.notes}</p>
                </div>
              ) : null}
              {invoice.terms ? (
                <div>
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Terms
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm">{invoice.terms}</p>
                </div>
              ) : null}
              {customEntries.map(([key, value]) => (
                <div key={key}>
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    {key}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm">
                    {Array.isArray(value) ? value.join(", ") : String(value)}
                  </p>
                </div>
              ))}
            </section>
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border bg-card p-5">
            <h2 className="text-sm font-semibold">Totals</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="mono-numeric">{moneyWithSymbol(invoice.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">
                  {session?.tax.label ?? "Sales tax"}
                </dt>
                <dd className="mono-numeric">{moneyWithSymbol(invoice.totalSalesTax)}</dd>
              </div>
              <div className="flex items-center justify-between border-t pt-2 text-base font-semibold">
                <dt>Grand total</dt>
                <dd className="mono-numeric">{moneyWithSymbol(invoice.grandTotal)}</dd>
              </div>
            </dl>
            <p className="mt-3 border-t pt-3 text-xs leading-relaxed text-muted-foreground">
              {invoice.grandTotalInWords}
            </p>
          </div>

          <div className="rounded-xl border bg-card p-5 text-sm">
            <h2 className="text-sm font-semibold">Reference</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Invoice number</dt>
                <dd className="mono-numeric">{invoice.formattedNumber}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Invoice date</dt>
                <dd>{date(invoice.invoiceDate)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Due date</dt>
                <dd>{date(invoice.dueDate)}</dd>
              </div>
              {invoice.reference ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Reference</dt>
                  <dd className="truncate">{invoice.reference}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </aside>
      </div>

      <Dialog open={voidOpen} onOpenChange={setVoidOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Void invoice {invoice.formattedNumber}?</DialogTitle>
            <DialogDescription>
              Voiding keeps the invoice and its number on record but removes any public link. This
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Reason" htmlFor="void-reason" required>
              <textarea
                id="void-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Explain why this invoice is being voided"
              />
            </Field>
            <FormError message={voidError} />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setVoidOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={voidMutation.isPending || reason.trim().length < 3}
              onClick={() => voidMutation.mutate({ reason: reason.trim() })}
            >
              {voidMutation.isPending ? "Voiding…" : "Void invoice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

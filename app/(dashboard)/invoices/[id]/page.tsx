"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Ban,
  CalendarDays,
  ExternalLink,
  FileText,
  ListChecks,
  Printer,
  ReceiptText,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Field, FormError } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LoadingPanel, QueryError } from "@/components/shared/query-state";
import { EmptyState } from "@/components/shared/empty-state";
import { useSession } from "@/components/providers/session-provider";
import { useFormat } from "@/lib/hooks/use-format";
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { InvoiceDto } from "@/lib/types";
import type { RenderedDocument } from "@/lib/services/template-service";
import { composeInvoiceDocument } from "@/lib/utils/invoice-document";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

type ViewMode = "document" | "details";

function ViewerTabs({ value, onChange }: { value: ViewMode; onChange: (value: ViewMode) => void }) {
  const tabs: Array<{ id: ViewMode; label: string; icon: typeof FileText }> = [
    { id: "document", label: "Document", icon: FileText },
    { id: "details", label: "Details", icon: ListChecks },
  ];

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border bg-background/70 p-1"
      role="tablist"
      aria-label="Invoice view"
      onKeyDown={(event) => {
        const buttons = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>("[role='tab']")
        );
        const activeIndex = buttons.indexOf(event.target as HTMLButtonElement);
        const nextIndex =
          event.key === "ArrowRight"
            ? (activeIndex + 1) % buttons.length
            : event.key === "ArrowLeft"
              ? (activeIndex - 1 + buttons.length) % buttons.length
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? buttons.length - 1
                  : -1;

        if (nextIndex >= 0) {
          event.preventDefault();
          const nextButton = buttons[nextIndex];
          nextButton?.focus();
          if (nextButton?.id === "invoice-tab-document") onChange("document");
          if (nextButton?.id === "invoice-tab-details") onChange("details");
        }
      }}
    >
      {tabs.map((tab) => {
        const active = value === tab.id;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`invoice-tab-${tab.id}`}
            aria-selected={active}
            aria-controls={`invoice-panel-${tab.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
              active
                ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function DocumentPreview({
  document,
  isLoading,
  isError,
  error,
  isFetching,
  onRetry,
}: {
  document?: RenderedDocument;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  onRetry: () => void;
}) {
  const srcDoc = useMemo(() => (document ? composeInvoiceDocument(document) : ""), [document]);

  if (isLoading) {
    return (
      <div className="space-y-4 bg-muted/25 p-5 sm:p-6" role="status" aria-live="polite">
        <span className="sr-only">Rendering invoice preview…</span>
        <div className="mx-auto max-w-[210mm] space-y-4 rounded-lg border bg-white p-8 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-10 w-10 rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-8 py-6">
            <div className="space-y-2">
              <Skeleton className="h-2.5 w-16" />
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-32" />
            </div>
            <div className="ml-auto space-y-2">
              <Skeleton className="ml-auto h-2.5 w-20" />
              <Skeleton className="ml-auto h-3 w-28" />
            </div>
          </div>
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError || !document) {
    return (
      <div className="p-5 sm:p-6">
        <QueryError
          title="The document preview couldn't be rendered"
          error={error}
          onRetry={onRetry}
          isRetrying={isFetching}
        />
      </div>
    );
  }

  return (
    <div className="bg-muted/25 p-3 sm:p-5">
      <div className="mx-auto max-w-[210mm]">
        {/* Scripts remain blocked; same-origin is only needed for local invoice fonts. */}
        <iframe
          title="Invoice document preview"
          srcDoc={srcDoc}
          sandbox="allow-same-origin"
          className="h-[68vh] min-h-[520px] w-full rounded-lg border bg-white shadow-lg"
        />
      </div>
    </div>
  );
}

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { can, session } = useSession();
  const { moneyWithSymbol, date, dateOnly } = useFormat();
  const { toast } = useToast();

  const [view, setView] = useState<ViewMode>("document");
  const [voidOpen, setVoidOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [voidError, setVoidError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["invoice", params.id],
    queryFn: () =>
      apiClient.get<{ invoice: InvoiceDto }>(`/invoices/${params.id}`).then((r) => r.invoice),
    enabled: Boolean(params.id),
  });

  const documentQuery = useQuery({
    queryKey: ["invoice", "document", params.id],
    queryFn: () =>
      apiClient
        .get<{ document: RenderedDocument }>(`/invoices/${params.id}/document`)
        .then((result) => result.document),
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

  if (query.isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Invoice"
          title="Loading invoice…"
          description="Preparing the document viewer."
        />
        <LoadingPanel label="Loading invoice" rows={3} />
      </div>
    );
  }

  if (query.isError && !query.data) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Invoice" title="Invoice unavailable" />
        <QueryError
          title="We couldn't load this invoice"
          error={query.error}
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
        <Button asChild variant="outline" className="w-fit">
          <Link href="/invoices">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to invoices
          </Link>
        </Button>
      </div>
    );
  }

  if (!query.data) {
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

  const customer = invoice.customerSnapshot;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Invoice"
        title={invoice.formattedNumber}
        description={`Issued ${dateOnly(invoice.invoiceDate)}${invoice.dueDate ? ` · due ${dateOnly(invoice.dueDate)}` : ""}`}
        actions={
          <>
            <StatusBadge status={invoice.status} />
            <Button asChild variant="outline">
              <Link
                href={`/invoices/${invoice._id}/print`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Printer className="mr-2 h-4 w-4" />
                Print / PDF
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
          <strong className="font-semibold">
            Voided {invoice.voidedAt ? date(invoice.voidedAt) : ""}.
          </strong>{" "}
          {invoice.voidReason}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <section className="min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-card/80 px-3 py-2.5 sm:px-4">
            <ViewerTabs value={view} onChange={setView} />
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="hidden items-center gap-1.5 sm:flex">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    documentQuery.isError ? "bg-destructive" : "bg-emerald-500"
                  )}
                  aria-hidden="true"
                />
                {documentQuery.isError ? "Preview unavailable" : "Rendered document"}
              </span>
              <Button asChild size="sm" variant="ghost">
                <Link
                  href={`/invoices/${invoice._id}/print`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open full view
                  <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>

          <div
            role="tabpanel"
            id="invoice-panel-document"
            aria-labelledby="invoice-tab-document"
            hidden={view !== "document"}
          >
            <DocumentPreview
              document={documentQuery.data}
              isLoading={documentQuery.isLoading}
              isError={documentQuery.isError}
              error={documentQuery.error}
              isFetching={documentQuery.isFetching}
              onRetry={() => void documentQuery.refetch()}
            />
          </div>

          <div
            role="tabpanel"
            id="invoice-panel-details"
            aria-labelledby="invoice-tab-details"
            hidden={view !== "details"}
            className="animate-fade-in space-y-5 p-4 sm:p-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border bg-background/40 p-4">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Billed to
                </p>
                <p className="mt-1.5 text-base font-semibold">{customer.name}</p>
                {customer.address ? (
                  <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                    {customer.address}
                  </p>
                ) : null}
                <dl className="mt-3 space-y-1 text-sm text-muted-foreground">
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0">Email</dt>
                    <dd className="min-w-0 truncate">{customer.email || "—"}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0">Phone</dt>
                    <dd className="min-w-0 truncate">{customer.phone || "—"}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0">
                      {session?.tax.registrationLabel ?? "Tax reg."}
                    </dt>
                    <dd className="min-w-0 truncate">{customer.salesTaxRegistrationNo || "—"}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0">{session?.tax.secondaryIdLabel ?? "NTN"}</dt>
                    <dd className="min-w-0 truncate">{customer.ntn || "—"}</dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-lg border bg-background/40 p-4">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Invoice details
                </p>
                <dl className="mt-2 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Number</dt>
                    <dd className="mono-numeric font-medium">{invoice.formattedNumber}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      Issued
                    </dt>
                    <dd>{dateOnly(invoice.invoiceDate)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      Due
                    </dt>
                    <dd>{invoice.dueDate ? dateOnly(invoice.dueDate) : "—"}</dd>
                  </div>
                  {invoice.reference ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-muted-foreground">Reference</dt>
                      <dd className="min-w-0 truncate">{invoice.reference}</dd>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Status</dt>
                    <dd>
                      <StatusBadge status={invoice.status} />
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground">
                      <th className="px-3 py-2.5 text-left font-semibold">#</th>
                      <th className="px-3 py-2.5 text-left font-semibold">Description</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Rate</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Tax</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.lineItems.map((item) => (
                      <tr key={item.srNo} className="border-b last:border-0">
                        <td className="px-3 py-2.5 text-muted-foreground">{item.srNo}</td>
                        <td className="px-3 py-2.5">{item.description}</td>
                        <td className="px-3 py-2.5 text-right mono-numeric">{item.quantity}</td>
                        <td className="px-3 py-2.5 text-right mono-numeric">
                          {moneyWithSymbol(item.rate)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted-foreground mono-numeric">
                          {item.gstPercent}%
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium mono-numeric">
                          {moneyWithSymbol(item.valueIncludingTax)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t bg-muted/20">
                      <td colSpan={5} className="px-3 py-2.5 text-right text-muted-foreground">
                        Grand total
                      </td>
                      <td className="px-3 py-2.5 text-right text-base font-semibold mono-numeric">
                        {moneyWithSymbol(invoice.grandTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {invoice.notes || invoice.terms || customEntries.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {invoice.notes ? (
                  <div className="rounded-lg border bg-background/40 p-4">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Notes
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm">{invoice.notes}</p>
                  </div>
                ) : null}
                {invoice.terms ? (
                  <div className="rounded-lg border bg-background/40 p-4">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Terms
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm">{invoice.terms}</p>
                  </div>
                ) : null}
                {customEntries.map(([key, value]) => (
                  <div key={key} className="rounded-lg border bg-background/40 p-4">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      {key}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm">
                      {Array.isArray(value) ? value.join(", ") : String(value)}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="border-b bg-gradient-to-br from-emerald-500/10 via-transparent to-transparent p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Amount due
                </p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight mono-numeric">
                {moneyWithSymbol(invoice.grandTotal)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {invoice.dueDate ? `Due ${dateOnly(invoice.dueDate)}` : "No due date set"}
              </p>
            </div>
            <dl className="space-y-2 p-5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="mono-numeric">{moneyWithSymbol(invoice.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">{session?.tax.label ?? "Sales tax"}</dt>
                <dd className="mono-numeric">{moneyWithSymbol(invoice.totalSalesTax)}</dd>
              </div>
              <div className="flex items-center justify-between border-t pt-2 text-base font-semibold">
                <dt>Grand total</dt>
                <dd className="mono-numeric">{moneyWithSymbol(invoice.grandTotal)}</dd>
              </div>
            </dl>
            <p className="border-t px-5 py-3 text-xs leading-relaxed text-muted-foreground">
              {invoice.grandTotalInWords}
            </p>
          </div>

          <div className="rounded-xl border bg-card p-5 text-sm shadow-sm">
            <h2 className="text-sm font-semibold">Quick actions</h2>
            <div className="mt-3 flex flex-col gap-2">
              <Button asChild variant="outline" className="justify-start">
                <Link href={`/invoices/${invoice._id}/print`} target="_blank">
                  <Printer className="mr-2 h-4 w-4" />
                  Print or save as PDF
                </Link>
              </Button>
              {can("invoice:void") && invoice.status === "issued" ? (
                <Button
                  variant="outline"
                  className="justify-start"
                  onClick={() => setVoidOpen(true)}
                >
                  <Ban className="mr-2 h-4 w-4" />
                  Void this invoice
                </Button>
              ) : null}
              <Button asChild variant="ghost" className="justify-start">
                <Link href="/invoices">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to all invoices
                </Link>
              </Button>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-5 text-sm shadow-sm">
            <h2 className="text-sm font-semibold">Document</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Rendered from</dt>
                <dd>Saved template</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Last updated</dt>
                <dd>{date(invoice.updatedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Created</dt>
                <dd>{date(invoice.createdAt)}</dd>
              </div>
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

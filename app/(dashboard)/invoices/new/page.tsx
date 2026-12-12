"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Field, FormError } from "@/components/shared/field";
import { QueryError } from "@/components/shared/query-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/components/providers/session-provider";
import { useFormat } from "@/lib/hooks/use-format";
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { CustomerDto, InvoiceDto, ProductDto } from "@/lib/types";
import type { CustomFieldDefinition, InvoiceFormDefinition } from "@/lib/config/forms";
import { DEFAULT_INVOICE_FORM } from "@/lib/config/forms";
import type { PlatformSettings } from "@/lib/config/settings";
import { calculateInvoiceTotals, calculateLineItem } from "@/lib/services/calculation-service";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { queryKeys } from "@/lib/query-keys";

interface ActiveFormDto {
  id: string | null;
  version: number;
  name: string;
  definition: InvoiceFormDefinition;
  isDefault: boolean;
}

interface LineDraft {
  key: string;
  productId: string;
  quantity: string;
}

function toInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  date.setDate(date.getDate() + days);
  return toInputDate(date);
}

/**
 * Line ids are deterministic on purpose: generating a random UUID during render
 * made the server HTML and the hydrating client HTML disagree, which React
 * reports as a hydration mismatch. New rows added after mount get ids from a
 * client-only counter, so they never participate in hydration.
 */
function newLine(key: string): LineDraft {
  return {
    key,
    productId: "",
    quantity: "1",
  };
}

const WIDTH_CLASS: Record<CustomFieldDefinition["width"], string> = {
  full: "sm:col-span-2",
  half: "sm:col-span-1",
  third: "sm:col-span-1",
};

export default function NewInvoicePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { session } = useSession();
  const { moneyWithSymbol, dateOnly } = useFormat();

  const nextLineId = useRef(1);
  const lineProductRefs = useRef(new Map<string, HTMLSelectElement>());
  const pendingFocusKey = useRef<string | null>(null);
  const mobileActionRef = useRef<HTMLDivElement>(null);
  const submissionLock = useRef(false);
  const submitted = useRef(false);
  const dirtyRef = useRef(false);
  const formErrorRef = useRef<HTMLDivElement>(null);
  const [customerId, setCustomerId] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({});
  const [lines, setLines] = useState<LineDraft[]>(() => [newLine("line-0")]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [hasEdits, setHasEdits] = useState(false);

  useEffect(() => {
    dirtyRef.current = hasEdits;
  }, [hasEdits]);

  useEffect(() => {
    const key = pendingFocusKey.current;
    if (!key) return;
    lineProductRefs.current.get(key)?.focus();
    pendingFocusKey.current = null;
  }, [lines]);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current || submitted.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const confirmInternalNavigation = (event: MouseEvent) => {
      if (!dirtyRef.current || submitted.current || !(event.target instanceof Element)) return;
      const link = event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== "_self") return;

      const destination = new URL(link.href, window.location.href);
      if (
        destination.origin !== window.location.origin ||
        destination.href === window.location.href
      )
        return;
      if (!window.confirm("Leave this invoice? Your changes have not been saved.")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }

      dirtyRef.current = false;
    };

    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", confirmInternalNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", confirmInternalNavigation, true);
    };
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const updateKeyboardInset = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      mobileActionRef.current?.style.setProperty("--keyboard-inset", `${inset}px`);
    };

    updateKeyboardInset();
    viewport.addEventListener("resize", updateKeyboardInset);
    viewport.addEventListener("scroll", updateKeyboardInset);
    return () => {
      viewport.removeEventListener("resize", updateKeyboardInset);
      viewport.removeEventListener("scroll", updateKeyboardInset);
    };
  }, []);

  // Dates depend on the user's clock/timezone, so they are set after mount.
  // Rendering them on the server risked a value that differs from the browser's.
  useEffect(() => {
    const now = toInputDate(new Date());
    setInvoiceDate((current) => current || now);
    setDueDate((current) => current || now);
  }, []);

  const customersQuery = useQuery({
    queryKey: ["customers", "active"],
    queryFn: () =>
      apiClient
        .get<{ customers: CustomerDto[] }>("/customers", { active: "true", limit: 100 })
        .then((result) => result.customers),
  });

  const productsQuery = useQuery({
    queryKey: ["products", "active"],
    queryFn: () =>
      apiClient
        .get<{ products: ProductDto[] }>("/products", { active: "true", limit: 100 })
        .then((result) => result.products),
  });

  const formQuery = useQuery({
    queryKey: queryKeys.invoiceForm.activeTenantForm,
    queryFn: () => apiClient.get<{ form: ActiveFormDto }>("/forms/invoice").then((r) => r.form),
  });

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings.tenant.resolved,
    queryFn: () =>
      apiClient.get<{ settings: PlatformSettings }>("/settings").then((r) => r.settings),
  });

  const form = formQuery.data;
  // Treat an incomplete cached/API form as the platform default so an older
  // cached response cannot crash the page while form setup is being repaired.
  const formDefinition: InvoiceFormDefinition = form?.definition ?? DEFAULT_INVOICE_FORM;
  const settings = settingsQuery.data;

  useEffect(() => {
    if (!settings || initialized) return;
    setTerms(settings.invoice.terms);
    setNotes(settings.invoice.notes);
    setDueDate(addDays(invoiceDate, settings.invoice.dueDays));
    setInitialized(true);
  }, [settings, initialized, invoiceDate]);

  useEffect(() => {
    if (!form) return;
    const defaults: Record<string, unknown> = {};
    for (const field of formDefinition.customFields) {
      if (field.defaultValue !== undefined) defaults[field.key] = field.defaultValue;
    }
    setCustomFields((current) => ({ ...defaults, ...current }));
  }, [form, formDefinition]);

  const productMap = useMemo(
    () => new Map((productsQuery.data ?? []).map((product) => [product._id, product])),
    [productsQuery.data]
  );

  const calculatedLines = useMemo(
    () =>
      lines.map((line) => {
        const product = productMap.get(line.productId);
        const quantity = Number(line.quantity);
        if (!product || !Number.isInteger(quantity) || quantity <= 0) return null;
        return {
          product,
          quantity,
          calculation: calculateLineItem(quantity, product.rate, product.gstPercent),
        };
      }),
    [lines, productMap]
  );
  const totals = useMemo(
    () =>
      calculateInvoiceTotals(calculatedLines.flatMap((line) => (line ? [line.calculation] : []))),
    [calculatedLines]
  );
  const [announcedTotal, setAnnouncedTotal] = useState(totals.grandTotal);
  useEffect(() => {
    const timeout = window.setTimeout(() => setAnnouncedTotal(totals.grandTotal), 350);
    return () => window.clearTimeout(timeout);
  }, [totals.grandTotal]);
  useEffect(() => {
    if (error) formErrorRef.current?.focus();
  }, [error]);
  const selectedCustomer = (customersQuery.data ?? []).find(
    (customer) => customer._id === customerId
  );
  const setupQueries = [customersQuery, productsQuery, formQuery, settingsQuery];
  const setupLoading = setupQueries.some((query) => query.isLoading);
  const setupError = setupQueries.find((query) => query.isError);
  const canIssue =
    !setupLoading &&
    !setupError &&
    (customersQuery.data?.length ?? 0) > 0 &&
    (productsQuery.data?.length ?? 0) > 0;

  const coreFields = formDefinition.coreFields ?? [];
  const visibleCore = (key: string) =>
    coreFields.find((field) => field.key === key)?.visible !== false;
  const coreLabel = (key: string, fallback: string) =>
    coreFields.find((field) => field.key === key)?.label ?? fallback;

  const extraSections = useMemo(() => {
    if (!form) return [];
    const customBySection = new Map<string, CustomFieldDefinition[]>();
    for (const field of formDefinition.customFields) {
      if (!field.visible) continue;
      const list = customBySection.get(field.section) ?? [];
      list.push(field);
      customBySection.set(field.section, list);
    }
    return [...customBySection.entries()]
      .map(([sectionKey, fields]) => ({
        key: sectionKey,
        section: formDefinition.sections.find((item) => item.key === sectionKey),
        fields: fields.sort((a, b) => a.order - b.order),
      }))
      .sort((a, b) => (a.section?.order ?? 99) - (b.section?.order ?? 99));
  }, [form, formDefinition]);

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  function removeLine(key: string) {
    lineProductRefs.current.delete(key);
    setHasEdits(true);
    setLines((current) => {
      if (current.length === 1) return current;
      return current.filter((line) => line.key !== key);
    });
  }

  function addLine(afterKey?: string) {
    if (lines.length >= 100) return;
    setHasEdits(true);
    const key = `line-${nextLineId.current++}`;
    pendingFocusKey.current = key;
    const newRow = newLine(key);
    setLines((current) => {
      if (current.length >= 100) return current;
      if (!afterKey) return [...current, newRow];
      const index = current.findIndex((line) => line.key === afterKey);
      return [...current.slice(0, index + 1), newRow, ...current.slice(index + 1)];
    });
  }

  function duplicateLine(key: string) {
    if (lines.length >= 100) return;
    const original = lines.find((line) => line.key === key);
    if (!original) return;
    const keyForCopy = `line-${nextLineId.current++}`;
    const copy = { ...original, key: keyForCopy };
    pendingFocusKey.current = keyForCopy;
    setHasEdits(true);
    setLines((current) => {
      if (current.length >= 100) return current;
      const index = current.findIndex((line) => line.key === key);
      if (index < 0) return current;
      return [...current.slice(0, index + 1), copy, ...current.slice(index + 1)];
    });
  }

  function moveLine(key: string, direction: -1 | 1) {
    setHasEdits(true);
    setLines((current) => {
      const index = current.findIndex((line) => line.key === key);
      const destination = index + direction;
      if (index < 0 || destination < 0 || destination >= current.length) return current;
      const reordered = [...current];
      [reordered[index], reordered[destination]] = [reordered[destination], reordered[index]];
      return reordered;
    });
  }

  function setCustomField(key: string, value: unknown) {
    setCustomFields((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionLock.current) return;
    setError(null);

    if (!customerId) {
      setError("Select a customer before issuing the invoice.");
      return;
    }
    if (!invoiceDate) {
      setError("An invoice date is required.");
      return;
    }

    const hasInvalidQuantity = lines.some((line) => {
      if (!line.productId) return false;
      const quantity = Number(line.quantity);
      return !Number.isInteger(quantity) || quantity < 1 || quantity > 1_000_000;
    });
    if (hasInvalidQuantity) {
      setError("Each selected product needs a whole-number quantity between 1 and 1,000,000.");
      return;
    }

    const lineItems = lines
      .map((line) => ({ productId: line.productId, quantity: Number(line.quantity) }))
      .filter((line) => line.productId && Number.isInteger(line.quantity) && line.quantity > 0);

    if (lineItems.length === 0) {
      setError("Add at least one line item with a product and quantity.");
      return;
    }

    const payload = {
      invoiceDate,
      dueDate: dueDate || undefined,
      customerId,
      lineItems,
      reference: reference || undefined,
      notes: notes || undefined,
      terms: terms || undefined,
      customFields,
    };

    submissionLock.current = true;
    setSubmitting(true);
    try {
      const result = await apiClient.postIdempotent<{ invoice: InvoiceDto }>("/invoices", payload);
      submitted.current = true;
      dirtyRef.current = false;
      toast({ title: "Invoice issued", description: result.invoice.formattedNumber });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      router.push(`/invoices/${result.invoice._id}`);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not issue the invoice. Please try again."
      );
    } finally {
      submissionLock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh space-y-5 pb-28 lg:pb-0">
      <PageHeader
        title="New invoice"
        titleClassName="font-sans text-3xl font-semibold tracking-tight sm:text-4xl"
        description="Rates, tax, and totals are recalculated on the server when the invoice is issued."
        actions={
          <>
            {hasEdits ? (
              <span className="text-xs text-muted-foreground" role="status" aria-live="polite">
                Changes not saved
              </span>
            ) : null}
            <Button asChild variant="outline" className="min-h-11">
              <Link href="/invoices">
                <ArrowLeft aria-hidden="true" />
                Invoices
              </Link>
            </Button>
          </>
        }
      />

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        Invoice total {moneyWithSymbol(announcedTotal)}
      </p>

      {setupLoading ? (
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          Loading customers, products, and invoice settings…
        </p>
      ) : null}
      {setupError ? (
        <QueryError
          title="Invoice setup could not be loaded"
          error={setupError.error}
          onRetry={() => {
            void customersQuery.refetch();
            void productsQuery.refetch();
            void formQuery.refetch();
            void settingsQuery.refetch();
          }}
          isRetrying={setupLoading}
        />
      ) : null}
      {!setupLoading && !setupError && customersQuery.data?.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="mb-0 text-foreground">Add an active customer before issuing an invoice.</p>
          <Button asChild variant="outline" className="min-h-11">
            <Link href="/customers">Add customer</Link>
          </Button>
        </div>
      ) : null}
      {!setupLoading && !setupError && productsQuery.data?.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="mb-0 text-foreground">Add an active product before issuing an invoice.</p>
          <Button asChild variant="outline" className="min-h-11">
            <Link href="/products">Add product</Link>
          </Button>
        </div>
      ) : null}

      <form
        id="invoice-form"
        onSubmit={submit}
        onChange={() => setHasEdits(true)}
        onKeyDown={(event) => {
          if (
            event.altKey &&
            event.shiftKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            event.key.toLowerCase() === "n" &&
            !(event.target instanceof HTMLTextAreaElement)
          ) {
            event.preventDefault();
            addLine();
          }
        }}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-0"
      >
        <div className="space-y-5">
          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <h2 className="text-base font-semibold">Invoice details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {visibleCore("customer") ? (
                <Field
                  label={coreLabel("customer", "Bill to")}
                  htmlFor="customer"
                  required
                  className="sm:col-span-2"
                >
                  <select
                    id="customer"
                    value={customerId}
                    onChange={(event) => setCustomerId(event.target.value)}
                    required
                    className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                  >
                    <option value="">Select a customer…</option>
                    {(customersQuery.data ?? []).map((customer) => (
                      <option key={customer._id} value={customer._id}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                  {customersQuery.data?.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No active customers.{" "}
                      <Link href="/customers" className="text-primary hover:underline">
                        Add one first
                      </Link>
                      .
                    </p>
                  ) : null}
                </Field>
              ) : null}

              {visibleCore("invoiceDate") ? (
                <Field
                  label={coreLabel("invoiceDate", "Invoice date")}
                  htmlFor="invoiceDate"
                  required
                >
                  <Input
                    id="invoiceDate"
                    type="date"
                    value={invoiceDate}
                    onChange={(event) => setInvoiceDate(event.target.value)}
                    required
                  />
                </Field>
              ) : null}

              {visibleCore("dueDate") ? (
                <Field label={coreLabel("dueDate", "Due date")} htmlFor="dueDate">
                  <Input
                    id="dueDate"
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </Field>
              ) : null}

              {visibleCore("reference") ? (
                <Field
                  label={coreLabel("reference", "Reference")}
                  htmlFor="reference"
                  className="sm:col-span-2"
                >
                  <Input
                    id="reference"
                    value={reference}
                    onChange={(event) => setReference(event.target.value)}
                    placeholder="Purchase order or internal reference"
                  />
                </Field>
              ) : null}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">Line items</h2>
                <p className="mb-0 mt-1 text-xs text-muted-foreground">
                  {lines.length} of 100 lines · Press Alt+Shift+N to add a line
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shrink-0"
                onClick={() => addLine()}
                disabled={lines.length >= 100}
                aria-keyshortcuts="Alt+Shift+N"
              >
                <Plus aria-hidden="true" />
                Add line
              </Button>
            </div>

            <div className="mt-4 space-y-3">
              {lines.map((line, index) => {
                const calculated = calculatedLines[index];
                const quantity = Number(line.quantity);
                const invalidQuantity = Boolean(
                  line.productId &&
                  (!Number.isInteger(quantity) || quantity < 1 || quantity > 1_000_000)
                );
                return (
                  <div
                    key={line.key}
                    className="grid gap-3 rounded-lg border border-border/70 bg-background/50 p-3 sm:grid-cols-[minmax(0,1fr)_6rem_8rem] sm:items-end"
                  >
                    <Field
                      label={`Line ${index + 1} product`}
                      htmlFor={`product-${line.key}`}
                      className="sm:col-span-1"
                    >
                      <select
                        id={`product-${line.key}`}
                        ref={(element) => {
                          if (element) lineProductRefs.current.set(line.key, element);
                          else lineProductRefs.current.delete(line.key);
                        }}
                        value={line.productId}
                        onChange={(event) =>
                          updateLine(line.key, { productId: event.target.value })
                        }
                        className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                      >
                        <option value="">Select product…</option>
                        {(productsQuery.data ?? []).map((item) => (
                          <option key={item._id} value={item._id}>
                            {item.name} · {moneyWithSymbol(item.rate)} · {item.gstPercent}%
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Qty" htmlFor={`qty-${line.key}`}>
                      <Input
                        id={`qty-${line.key}`}
                        type="number"
                        min={1}
                        max={1_000_000}
                        step={1}
                        required={Boolean(line.productId)}
                        value={line.quantity}
                        aria-invalid={invalidQuantity}
                        aria-describedby={invalidQuantity ? `qty-error-${line.key}` : undefined}
                        onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                          event.preventDefault();
                          const nextLine = lines[index + 1];
                          if (nextLine) lineProductRefs.current.get(nextLine.key)?.focus();
                          else addLine(line.key);
                        }}
                        className="text-base sm:text-sm"
                      />
                      {invalidQuantity ? (
                        <span
                          id={`qty-error-${line.key}`}
                          className="block text-xs text-destructive"
                        >
                          Use a whole number from 1 to 1,000,000.
                        </span>
                      ) : null}
                    </Field>
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-semibold text-muted-foreground">Line total</p>
                      <p className="mt-1 text-sm font-semibold tabular-nums">
                        {calculated
                          ? moneyWithSymbol(calculated.calculation.valueIncludingTax)
                          : "—"}
                      </p>
                      <p className="text-[0.68rem] text-muted-foreground">
                        {calculated
                          ? `incl. ${moneyWithSymbol(calculated.calculation.salesTax)} tax`
                          : "Select a product"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1 sm:col-span-3">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 text-muted-foreground"
                        onClick={() => moveLine(line.key, -1)}
                        disabled={index === 0}
                        aria-label={`Move line ${index + 1} up`}
                        title="Move up"
                      >
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 text-muted-foreground"
                        onClick={() => moveLine(line.key, 1)}
                        disabled={index === lines.length - 1}
                        aria-label={`Move line ${index + 1} down`}
                        title="Move down"
                      >
                        <ArrowDown aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 text-muted-foreground"
                        onClick={() => duplicateLine(line.key)}
                        disabled={lines.length >= 100}
                        aria-label={`Duplicate line ${index + 1}`}
                        title="Duplicate line"
                      >
                        <Copy aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 text-muted-foreground hover:text-destructive"
                        onClick={() => removeLine(line.key)}
                        disabled={lines.length === 1}
                        aria-label={`Remove line ${index + 1}`}
                        title="Remove line"
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {visibleCore("notes") || visibleCore("terms") ? (
            <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <h2 className="text-base font-semibold">Notes & terms</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {visibleCore("notes") ? (
                  <Field label={coreLabel("notes", "Notes")} htmlFor="notes">
                    <textarea
                      id="notes"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={3}
                      className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                    />
                  </Field>
                ) : null}
                {visibleCore("terms") ? (
                  <Field label={coreLabel("terms", "Terms")} htmlFor="terms">
                    <textarea
                      id="terms"
                      value={terms}
                      onChange={(event) => setTerms(event.target.value)}
                      rows={3}
                      className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                    />
                  </Field>
                ) : null}
              </div>
            </section>
          ) : null}

          {extraSections.map(({ key, section, fields }) => (
            <section key={key} className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <h2 className="text-base font-semibold">{section?.label ?? key}</h2>
              {section?.description ? (
                <p className="mt-1 text-xs text-muted-foreground">{section.description}</p>
              ) : null}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {fields.map((field) => (
                  <div key={field.key} className={cn(WIDTH_CLASS[field.width])}>
                    <CustomField
                      field={field}
                      value={customFields[field.key]}
                      onChange={(value) => setCustomField(field.key, value)}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}

          <p className="hidden sm:block text-xs text-muted-foreground">
            Configure which fields appear on this form under{" "}
            <Link href="/settings/forms" className="text-primary hover:underline">
              Invoice form
            </Link>
            .
          </p>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="overflow-hidden rounded-xl border border-border bg-white text-slate-900 shadow-[0_2px_10px_rgb(17_26_44/0.06)]">
            <div className="border-b border-slate-200 px-5 py-4">
              <p className="mb-0 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                Live estimate
              </p>
              <h2 className="mb-0 mt-1 text-lg font-semibold tracking-tight">Invoice</h2>
              <p className="mb-0 mt-1 text-xs leading-relaxed text-slate-500">
                Final invoice number and document are created when you issue the invoice. The server
                confirms totals.
              </p>
            </div>
            <div className="space-y-4 px-5 py-4">
              <div className="flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="mb-1 font-medium text-slate-500">From</p>
                  <p className="mb-0 break-words font-semibold text-slate-900">
                    {settings?.general.legalName ?? "Your business"}
                  </p>
                </div>
                <div className="min-w-0 text-right">
                  <p className="mb-1 font-medium text-slate-500">Bill to</p>
                  <p className="mb-0 break-words font-semibold text-slate-900">
                    {selectedCustomer?.name ?? "Choose a customer"}
                  </p>
                  {selectedCustomer?.email ? (
                    <p className="mb-0 mt-0.5 break-all text-slate-500">{selectedCustomer.email}</p>
                  ) : null}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-y border-slate-200 py-3 text-xs">
                <div>
                  <p className="mb-1 text-slate-500">Invoice date</p>
                  <p className="mb-0 font-medium text-slate-900">
                    {invoiceDate ? dateOnly(`${invoiceDate}T00:00:00.000Z`) : "Not set"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="mb-1 text-slate-500">Due date</p>
                  <p className="mb-0 font-medium text-slate-900">
                    {dueDate ? dateOnly(`${dueDate}T00:00:00.000Z`) : "Not set"}
                  </p>
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold text-slate-500">Items</p>
                <div
                  className="max-h-64 space-y-3 overflow-y-auto pr-1"
                  aria-label="Invoice preview line items"
                >
                  {lines.map((line, index) => {
                    const calculated = calculatedLines[index];
                    return (
                      <div
                        key={line.key}
                        className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="mb-0 break-words font-medium text-slate-900">
                            {calculated?.product.description ||
                              calculated?.product.name ||
                              "Select a product"}
                          </p>
                          {calculated ? (
                            <p className="mb-0 mt-0.5 text-slate-500">
                              {calculated.quantity} × {moneyWithSymbol(calculated.product.rate)} ·
                              incl. tax
                            </p>
                          ) : null}
                        </div>
                        <p className="mb-0 text-right font-medium tabular-nums text-slate-900">
                          {calculated
                            ? moneyWithSymbol(calculated.calculation.valueIncludingTax)
                            : "—"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
              <dl className="space-y-2 border-t border-slate-200 pt-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Subtotal</dt>
                  <dd className="mb-0 tabular-nums">{moneyWithSymbol(totals.subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="min-w-0 break-words text-slate-500">
                    {session?.tax.label ?? "Sales tax"}
                  </dt>
                  <dd className="mb-0 tabular-nums">{moneyWithSymbol(totals.totalSalesTax)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="mb-0 tabular-nums">{moneyWithSymbol(totals.grandTotal)}</dd>
                </div>
              </dl>
            </div>
          </div>
          <div className="space-y-2">
            {error ? (
              <div
                ref={formErrorRef}
                tabIndex={-1}
                className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FormError message={error} />
              </div>
            ) : null}

            <Button
              type="submit"
              className="hidden min-h-11 w-full lg:flex"
              disabled={submitting || !canIssue}
            >
              {submitting ? "Issuing…" : "Issue invoice"}
            </Button>
            <p className="mb-0 text-xs text-muted-foreground">
              The invoice number is allocated after validation and cannot be reused once issued.
            </p>
          </div>

          {form ? (
            <div className="rounded-xl border border-dashed bg-card/60 p-4 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">{form.name}</p>
              <p className="mt-1">
                {form.isDefault ? "Platform default form" : `Version ${form.version}`} ·{" "}
                {formDefinition.customFields.filter((field) => field.visible).length} custom fields
              </p>
            </div>
          ) : null}
        </aside>

        <div
          ref={mobileActionRef}
          style={{ bottom: "calc(var(--keyboard-inset, 0px) + env(safe-area-inset-bottom))" }}
          className="fixed inset-x-0 z-40 border-t border-border bg-card px-4 pt-3 pb-[0.75rem] shadow-[0_-8px_20px_rgb(17_26_44/0.08)] lg:hidden"
        >
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="mb-0 text-xs text-muted-foreground">Total</p>
              <p className="mb-0 truncate text-base font-semibold tabular-nums text-foreground">
                {moneyWithSymbol(totals.grandTotal)}
              </p>
            </div>
            <Button
              type="submit"
              className="min-h-11 shrink-0 px-5"
              disabled={submitting || !canIssue}
            >
              {submitting ? "Issuing…" : "Issue invoice"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

function CustomField({
  field,
  value,
  onChange,
}: {
  field: CustomFieldDefinition;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const label = (
    <span className="flex items-center gap-1">
      {field.label}
      {field.required ? <span className="text-destructive">*</span> : null}
    </span>
  );

  if (field.type === "checkbox") {
    return (
      <label className="flex items-center gap-2 pt-6 text-sm">
        <input
          type="checkbox"
          checked={value === true || value === "true"}
          onChange={(event) => onChange(event.target.checked)}
          className="h-4 w-4 rounded border-input accent-primary"
        />
        {label}
      </label>
    );
  }

  if (field.type === "textarea") {
    return (
      <Field label={label} htmlFor={field.key} hint={field.helpText} required={field.required}>
        <textarea
          id={field.key}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          rows={3}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          required={field.required}
        />
      </Field>
    );
  }

  if (field.type === "select") {
    return (
      <Field label={label} htmlFor={field.key} hint={field.helpText} required={field.required}>
        <select
          id={field.key}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          required={field.required}
        >
          <option value="">Select…</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </Field>
    );
  }

  if (field.type === "multiselect") {
    const selected = Array.isArray(value) ? (value as string[]) : [];
    return (
      <Field label={label} hint={field.helpText} required={field.required}>
        <div className="space-y-1.5 rounded-md border border-input bg-background p-2.5">
          {(field.options ?? []).map((option) => (
            <label key={option} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.includes(option)}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...selected, option]
                    : selected.filter((item) => item !== option);
                  onChange(next);
                }}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              {option}
            </label>
          ))}
        </div>
      </Field>
    );
  }

  const inputType =
    field.type === "number" || field.type === "currency"
      ? "number"
      : field.type === "date"
        ? "date"
        : field.type === "email"
          ? "email"
          : field.type === "url"
            ? "url"
            : field.type === "phone"
              ? "tel"
              : "text";

  return (
    <Field label={label} htmlFor={field.key} hint={field.helpText} required={field.required}>
      <Input
        id={field.key}
        type={inputType}
        value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.placeholder}
        step={field.type === "currency" ? "0.01" : undefined}
        min={field.validation.min}
        max={field.validation.max}
      />
    </Field>
  );
}

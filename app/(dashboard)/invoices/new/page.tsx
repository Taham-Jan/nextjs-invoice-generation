"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Field, FormError } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/components/providers/session-provider";
import { useFormat } from "@/lib/hooks/use-format";
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { CustomerDto, InvoiceDto, ProductDto } from "@/lib/types";
import type {
  CustomFieldDefinition,
  InvoiceFormDefinition,
} from "@/lib/config/forms";
import type { PlatformSettings } from "@/lib/config/settings";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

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

function newLine(): LineDraft {
  return {
    key:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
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
  const { moneyWithSymbol } = useFormat();

  const today = useMemo(() => toInputDate(new Date()), []);
  const [customerId, setCustomerId] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(today);
  const [dueDate, setDueDate] = useState(today);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({});
  const [lines, setLines] = useState<LineDraft[]>([newLine()]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [initialized, setInitialized] = useState(false);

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
    queryKey: ["form", "invoice"],
    queryFn: () => apiClient.get<{ form: ActiveFormDto }>("/forms/invoice").then((r) => r.form),
  });

  const settingsQuery = useQuery({
    queryKey: ["settings", "tenant"],
    queryFn: () =>
      apiClient.get<{ settings: PlatformSettings }>("/settings").then((r) => r.settings),
  });

  const form = formQuery.data;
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
    for (const field of form.definition.customFields) {
      if (field.defaultValue !== undefined) defaults[field.key] = field.defaultValue;
    }
    setCustomFields((current) => ({ ...defaults, ...current }));
  }, [form]);

  const productMap = useMemo(
    () => new Map((productsQuery.data ?? []).map((product) => [product._id, product])),
    [productsQuery.data]
  );

  const totals = useMemo(() => {
    let subtotal = 0;
    let totalTax = 0;
    for (const line of lines) {
      const product = productMap.get(line.productId);
      const quantity = Number.parseInt(line.quantity, 10);
      if (!product || !Number.isFinite(quantity) || quantity <= 0) continue;
      const base = product.rate * quantity;
      const tax = (base * product.gstPercent) / 100;
      subtotal += base;
      totalTax += tax;
    }
    return { subtotal, totalTax, grandTotal: subtotal + totalTax };
  }, [lines, productMap]);

  const coreFields = form?.definition.coreFields ?? [];
  const visibleCore = (key: string) =>
    coreFields.find((field) => field.key === key)?.visible !== false;
  const coreLabel = (key: string, fallback: string) =>
    coreFields.find((field) => field.key === key)?.label ?? fallback;

  const extraSections = useMemo(() => {
    if (!form) return [];
    const customBySection = new Map<string, CustomFieldDefinition[]>();
    for (const field of form.definition.customFields) {
      if (!field.visible) continue;
      const list = customBySection.get(field.section) ?? [];
      list.push(field);
      customBySection.set(field.section, list);
    }
    return [...customBySection.entries()]
      .map(([sectionKey, fields]) => ({
        key: sectionKey,
        section: form.definition.sections.find((item) => item.key === sectionKey),
        fields: fields.sort((a, b) => a.order - b.order),
      }))
      .sort((a, b) => (a.section?.order ?? 99) - (b.section?.order ?? 99));
  }, [form]);

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line))
    );
  }

  function removeLine(key: string) {
    setLines((current) => (current.length === 1 ? current : current.filter((line) => line.key !== key)));
  }

  function setCustomField(key: string, value: unknown) {
    setCustomFields((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!customerId) {
      setError("Select a customer before issuing the invoice.");
      return;
    }
    if (!invoiceDate) {
      setError("An invoice date is required.");
      return;
    }

    const lineItems = lines
      .map((line) => ({
        productId: line.productId,
        quantity: Number.parseInt(line.quantity, 10),
      }))
      .filter((line) => line.productId && Number.isFinite(line.quantity) && line.quantity > 0);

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

    setSubmitting(true);
    try {
      const result = await apiClient.postIdempotent<{ invoice: InvoiceDto }>("/invoices", payload);
      toast({ title: "Invoice issued", description: result.invoice.formattedNumber });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
      router.push(`/invoices/${result.invoice._id}`);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not issue the invoice. Please try again."
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Create"
        title="New invoice"
        description="Rates, tax, and totals are recalculated on the server when the invoice is issued."
        actions={
          <Button asChild variant="outline">
            <Link href="/invoices">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Link>
          </Button>
        }
      />

      <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          <section className="rounded-xl border bg-card p-5">
            <h2 className="text-sm font-semibold">Invoice details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {visibleCore("customer") ? (
                <Field label={coreLabel("customer", "Bill to")} htmlFor="customer" required className="sm:col-span-2">
                  <select
                    id="customer"
                    value={customerId}
                    onChange={(event) => setCustomerId(event.target.value)}
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                <Field label={coreLabel("invoiceDate", "Invoice date")} htmlFor="invoiceDate" required>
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
                <Field label={coreLabel("reference", "Reference")} htmlFor="reference" className="sm:col-span-2">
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

          <section className="rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Line items</h2>
              <Button type="button" variant="outline" size="sm" onClick={() => setLines((c) => [...c, newLine()])}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add line
              </Button>
            </div>

            <div className="mt-4 space-y-3">
              {lines.map((line, index) => {
                const product = productMap.get(line.productId);
                const quantity = Number.parseInt(line.quantity, 10);
                const base = product && Number.isFinite(quantity) ? product.rate * quantity : 0;
                const tax = product ? (base * product.gstPercent) / 100 : 0;
                return (
                  <div
                    key={line.key}
                    className="grid gap-3 rounded-lg border border-border/70 bg-background/50 p-3 sm:grid-cols-[minmax(0,1fr)_5.5rem_7rem_2rem] sm:items-end"
                  >
                    <Field label={`Line ${index + 1} product`} htmlFor={`product-${line.key}`}>
                      <select
                        id={`product-${line.key}`}
                        value={line.productId}
                        onChange={(event) => updateLine(line.key, { productId: event.target.value })}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                        step={1}
                        value={line.quantity}
                        onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                      />
                    </Field>
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-semibold text-muted-foreground">Line total</p>
                      <p className="mono-numeric mt-1 text-sm font-medium">
                        {moneyWithSymbol(base + tax)}
                      </p>
                      <p className="text-[0.68rem] text-muted-foreground">
                        incl. {moneyWithSymbol(tax)} tax
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-10 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => removeLine(line.key)}
                      disabled={lines.length === 1}
                      aria-label={`Remove line ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>

          {visibleCore("notes") || visibleCore("terms") ? (
            <section className="rounded-xl border bg-card p-5">
              <h2 className="text-sm font-semibold">Notes & terms</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {visibleCore("notes") ? (
                  <Field label={coreLabel("notes", "Notes")} htmlFor="notes">
                    <textarea
                      id="notes"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      rows={3}
                      className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                      className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </Field>
                ) : null}
              </div>
            </section>
          ) : null}

          {extraSections.map(({ key, section, fields }) => (
            <section key={key} className="rounded-xl border bg-card p-5">
              <h2 className="text-sm font-semibold">{section?.label ?? key}</h2>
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

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-xl border bg-card p-5">
            <h2 className="text-sm font-semibold">Summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="mono-numeric">{moneyWithSymbol(totals.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">
                  {session?.tax.label ?? "Sales tax"}
                </dt>
                <dd className="mono-numeric">{moneyWithSymbol(totals.totalTax)}</dd>
              </div>
              <div className="flex items-center justify-between border-t pt-2 text-base font-semibold">
                <dt>Grand total</dt>
                <dd className="mono-numeric">{moneyWithSymbol(totals.grandTotal)}</dd>
              </div>
            </dl>

            <FormError message={error} />

            <Button type="submit" className="mt-4 w-full" disabled={submitting}>
              {submitting ? "Issuing…" : "Issue invoice"}
            </Button>
            <p className="mt-3 text-xs text-muted-foreground">
              The invoice number is allocated after validation and cannot be reused once issued.
            </p>
          </div>

          {form ? (
            <div className="rounded-xl border border-dashed bg-card/60 p-4 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">{form.name}</p>
              <p className="mt-1">
                {form.isDefault ? "Platform default form" : `Version ${form.version}`} ·{" "}
                {form.definition.customFields.filter((field) => field.visible).length} custom fields
              </p>
            </div>
          ) : null}
        </aside>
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
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            <label key={option} className="flex items-center gap-2 text-sm">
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

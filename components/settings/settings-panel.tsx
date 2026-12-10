"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Landmark, Palette, ReceiptText, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/shared/field";
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { PlatformSettings, SettingKey } from "@/lib/config/settings";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

type EditableKey = Exclude<SettingKey, "security">;
type FieldKind = "text" | "number" | "color" | "textarea" | "checkbox" | "select";

interface FieldDef {
  name: string;
  label: string;
  kind: FieldKind;
  hint?: string;
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  span?: 1 | 2;
}

interface SectionDef {
  key: EditableKey;
  label: string;
  description: string;
  icon: typeof Settings2;
  fields: FieldDef[];
}

const SECTIONS: SectionDef[] = [
  {
    key: "general",
    label: "Business",
    description: "Legal identity and contact details printed on invoices.",
    icon: Building2,
    fields: [
      { name: "appName", label: "Display name", kind: "text" },
      { name: "legalName", label: "Legal name", kind: "text" },
      { name: "supportEmail", label: "Support email", kind: "text" },
      { name: "supportPhone", label: "Support phone", kind: "text" },
      { name: "website", label: "Website", kind: "text", placeholder: "https://example.com" },
      { name: "address", label: "Address", kind: "textarea", span: 2 },
      { name: "salesTaxRegistrationNo", label: "Sales tax registration no.", kind: "text" },
      { name: "ntn", label: "NTN / secondary tax ID", kind: "text" },
    ],
  },
  {
    key: "branding",
    label: "Branding",
    description: "Colours and footer used across the app and document templates.",
    icon: Palette,
    fields: [
      { name: "logoUrl", label: "Logo URL", kind: "text", span: 2, placeholder: "https://…/logo.png" },
      { name: "primaryColor", label: "Primary colour", kind: "color" },
      { name: "accentColor", label: "Accent colour", kind: "color" },
      { name: "invoiceFooter", label: "Invoice footer", kind: "textarea", span: 2 },
    ],
  },
  {
    key: "regional",
    label: "Regional",
    description: "Currency, locale, and date formatting for amounts and documents.",
    icon: Landmark,
    fields: [
      { name: "currencyCode", label: "Currency code", kind: "text", placeholder: "PKR" },
      { name: "currencySymbol", label: "Currency symbol", kind: "text", placeholder: "Rs." },
      { name: "locale", label: "Locale", kind: "text", placeholder: "en-PK" },
      {
        name: "dateFormat",
        label: "Date format",
        kind: "select",
        options: [
          { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
          { value: "MM/DD/YYYY", label: "MM/DD/YYYY" },
          { value: "YYYY-MM-DD", label: "YYYY-MM-DD" },
        ],
      },
      { name: "timezone", label: "Timezone", kind: "text", placeholder: "Asia/Karachi" },
      {
        name: "numberToWordsLocale",
        label: "Amount in words",
        kind: "select",
        options: [
          { value: "en", label: "English" },
          { value: "en-PK", label: "English (Pakistan)" },
          { value: "en-IN", label: "English (India)" },
          { value: "en-US", label: "English (US)" },
        ],
      },
    ],
  },
  {
    key: "tax",
    label: "Tax",
    description: "Tax labels and the default rate applied to new products.",
    icon: ReceiptText,
    fields: [
      { name: "label", label: "Tax label", kind: "text", placeholder: "Sales Tax" },
      { name: "shortLabel", label: "Short label", kind: "text", placeholder: "GST" },
      { name: "defaultRate", label: "Default rate (%)", kind: "number" },
      { name: "registrationLabel", label: "Registration label", kind: "text" },
      { name: "secondaryIdLabel", label: "Secondary ID label", kind: "text" },
      { name: "showTaxColumn", label: "Show tax column on documents", kind: "checkbox", span: 2 },
    ],
  },
  {
    key: "invoice",
    label: "Invoice rules",
    description: "Numbering, defaults, and public link policy.",
    icon: Settings2,
    fields: [
      { name: "prefix", label: "Number prefix", kind: "text" },
      { name: "padding", label: "Sequence padding", kind: "number" },
      {
        name: "resetPolicy",
        label: "Sequence reset",
        kind: "select",
        options: [
          { value: "never", label: "Never" },
          { value: "monthly", label: "Monthly" },
          { value: "yearly", label: "Yearly" },
        ],
      },
      { name: "dueDays", label: "Default due days", kind: "number" },
      { name: "terms", label: "Default terms", kind: "textarea", span: 2 },
      { name: "notes", label: "Default notes", kind: "textarea", span: 2 },
      { name: "publicLinksEnabled", label: "Allow public invoice links", kind: "checkbox", span: 2 },
    ],
  },
];

function toDraft(settings: PlatformSettings, key: EditableKey): Record<string, unknown> {
  return { ...(settings[key] as unknown as Record<string, unknown>) };
}

export function SettingsPanel({
  settings,
  overriddenSections = [],
  scope,
  readOnly = false,
}: {
  settings: PlatformSettings;
  overriddenSections?: string[];
  scope: "tenant" | "platform";
  readOnly?: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [active, setActive] = useState<EditableKey>("general");
  const [draft, setDraft] = useState<Record<string, unknown>>(() => toDraft(settings, "general"));
  const [error, setError] = useState<string | null>(null);

  const section = useMemo(() => SECTIONS.find((item) => item.key === active) ?? SECTIONS[0], [active]);
  const endpoint = scope === "platform" ? "/admin/settings" : "/settings";
  const isOverridden = overriddenSections.includes(active);

  useEffect(() => {
    setDraft(toDraft(settings, active));
    setError(null);
  }, [active, settings]);

  const save = useMutation({
    mutationFn: () =>
      apiClient.put<{ settings: PlatformSettings }>(endpoint, {
        key: active,
        value: draft,
      }),
    onSuccess: () => {
      toast({ title: `${section.label} settings saved` });
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
      void queryClient.invalidateQueries({ queryKey: ["session"] });
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Could not save settings."),
  });

  const reset = useMutation({
    mutationFn: () =>
      apiClient.delete<{ settings: PlatformSettings }>(endpoint, { key: active }),
    onSuccess: () => {
      toast({ title: `${section.label} reverted to platform defaults` });
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
      void queryClient.invalidateQueries({ queryKey: ["session"] });
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Could not reset settings."),
  });

  function update(name: string, value: unknown) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[15rem_1fr]">
      <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings sections">
        {SECTIONS.map((item) => {
          const Icon = item.icon;
          const selected = item.key === active;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActive(item.key)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors",
                selected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
              aria-current={selected ? "true" : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{item.label}</span>
              {scope === "tenant" && overriddenSections.includes(item.key as EditableKey) ? (
                <span
                  className={cn(
                    "ml-auto hidden h-1.5 w-1.5 rounded-full lg:block",
                    selected ? "bg-primary-foreground/70" : "bg-amber-500"
                  )}
                  title="Overridden for this company"
                />
              ) : null}
            </button>
          );
        })}
      </nav>

      <section className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">{section.label}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{section.description}</p>
          </div>
          {scope === "tenant" ? (
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[0.68rem] font-semibold",
                isOverridden
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  : "border-border bg-muted text-muted-foreground"
              )}
            >
              {isOverridden ? "Company override" : "Inherited from platform"}
            </span>
          ) : null}
        </div>

        <form
          className="mt-5 grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            save.mutate();
          }}
        >
          {section.fields.map((field) => {
            const value = draft[field.name];
            return (
              <div key={field.name} className={field.span === 2 ? "sm:col-span-2" : undefined}>
                {field.kind === "checkbox" ? (
                  <label className="flex items-center gap-2 pt-6 text-sm">
                    <input
                      type="checkbox"
                      checked={value === true}
                      onChange={(event) => update(field.name, event.target.checked)}
                      disabled={readOnly}
                      className="h-4 w-4 rounded border-input accent-primary"
                    />
                    {field.label}
                  </label>
                ) : field.kind === "textarea" ? (
                  <Field label={field.label} htmlFor={field.name} hint={field.hint}>
                    <textarea
                      id={field.name}
                      value={typeof value === "string" ? value : ""}
                      onChange={(event) => update(field.name, event.target.value)}
                      disabled={readOnly}
                      rows={3}
                      placeholder={field.placeholder}
                      className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                    />
                  </Field>
                ) : field.kind === "select" ? (
                  <Field label={field.label} htmlFor={field.name} hint={field.hint}>
                    <select
                      id={field.name}
                      value={typeof value === "string" ? value : ""}
                      onChange={(event) => update(field.name, event.target.value)}
                      disabled={readOnly}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                    >
                      {(field.options ?? []).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : field.kind === "color" ? (
                  <Field label={field.label} htmlFor={field.name} hint={field.hint}>
                    <div className="flex items-center gap-2">
                      <input
                        id={field.name}
                        type="color"
                        value={typeof value === "string" ? value : "#047857"}
                        onChange={(event) => update(field.name, event.target.value)}
                        disabled={readOnly}
                        className="h-10 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
                      />
                      <Input
                        value={typeof value === "string" ? value : ""}
                        onChange={(event) => update(field.name, event.target.value)}
                        disabled={readOnly}
                        className="font-mono text-xs"
                      />
                    </div>
                  </Field>
                ) : (
                  <Field label={field.label} htmlFor={field.name} hint={field.hint}>
                    <Input
                      id={field.name}
                      type={field.kind === "number" ? "number" : "text"}
                      value={typeof value === "number" ? String(value) : typeof value === "string" ? value : ""}
                      onChange={(event) =>
                        update(
                          field.name,
                          field.kind === "number" ? Number(event.target.value) : event.target.value
                        )
                      }
                      disabled={readOnly}
                      placeholder={field.placeholder}
                      step={field.kind === "number" ? "any" : undefined}
                    />
                  </Field>
                )}
              </div>
            );
          })}

          <div className="sm:col-span-2">
            <FormError message={error} />
          </div>

          {readOnly ? null : (
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Saving…" : "Save changes"}
              </Button>
              {scope === "tenant" && isOverridden ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={reset.isPending}
                  onClick={() => reset.mutate()}
                >
                  {reset.isPending ? "Reverting…" : "Revert to platform default"}
                </Button>
              ) : null}
            </div>
          )}
        </form>
      </section>
    </div>
  );
}

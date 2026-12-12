"use client";

import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Check,
  CircleUserRound,
  FileText,
  Globe2,
  Landmark,
  Palette,
  ReceiptText,
} from "lucide-react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";
import { Field, FormError } from "@/components/shared/field";
import { QueryError } from "@/components/shared/query-state";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_INVOICE_FORM, type InvoiceFormDefinition } from "@/lib/config/forms";
import { queryKeys } from "@/lib/query-keys";
import { PLATFORM_DEFAULTS, type PlatformSettings } from "@/lib/config/settings";
import { TEMPLATE_FONT_FAMILIES } from "@/lib/config/templates";
import { apiClient, ApiClientError } from "@/lib/api/client";
import type { TenantDto } from "@/lib/types";
import { tenantOnboardingSchema } from "@/lib/validations/entities-schema";
import { invoiceFormSettingsResponseSchema } from "@/lib/validations/form-response-schema";
import type { z } from "zod";

type OnboardingInput = z.input<typeof tenantOnboardingSchema>;
type OnboardingOutput = z.output<typeof tenantOnboardingSchema>;
type OnboardingDisplay = Omit<OnboardingOutput, "slug" | "adminPassword"> & {
  slug: string;
  adminPassword: string;
};

export interface CompanyOnboardingResult {
  tenant: TenantDto;
  admin?: { email: string; temporaryPassword: string };
}

interface CreateVariables {
  payload: OnboardingOutput;
  idempotencyKey: string;
  generatedPassword?: string;
}

const STEP_META = [
  { label: "Company & admin", icon: Building2 },
  { label: "Business", icon: Landmark },
  { label: "Region & tax", icon: Globe2 },
  { label: "Brand", icon: Palette },
  { label: "Invoice setup", icon: ReceiptText },
  { label: "Review", icon: Check },
] as const;

const STEP_FIELDS: FieldPath<OnboardingInput>[][] = [
  ["name", "slug", "adminName", "adminEmail", "adminPassword"],
  [
    "settings.general.legalName",
    "settings.general.supportEmail",
    "settings.general.supportPhone",
    "settings.general.website",
    "settings.general.address",
    "settings.general.salesTaxRegistrationNo",
    "settings.general.ntn",
  ],
  [
    "settings.regional.currencyCode",
    "settings.regional.currencySymbol",
    "settings.regional.locale",
    "settings.regional.dateFormat",
    "settings.regional.timezone",
    "settings.regional.numberToWordsLocale",
    "settings.tax.label",
    "settings.tax.shortLabel",
    "settings.tax.defaultRate",
    "settings.tax.showTaxColumn",
    "settings.tax.registrationLabel",
    "settings.tax.secondaryIdLabel",
  ],
  [
    "settings.branding.logoUrl",
    "settings.branding.primaryColor",
    "settings.branding.accentColor",
    "settings.branding.invoiceFooter",
  ],
  [
    "settings.invoice.prefix",
    "settings.invoice.padding",
    "settings.invoice.resetPolicy",
    "settings.invoice.dueDays",
    "settings.invoice.terms",
    "settings.invoice.notes",
    "settings.invoice.publicLinksEnabled",
    "invoiceForm",
    "templateFontFamily",
  ],
  [],
];

function secureRandomIndex(max: number): number {
  const bytes = new Uint8Array(1);
  const limit = 256 - (256 % max);
  do {
    crypto.getRandomValues(bytes);
  } while (bytes[0]! >= limit);
  return bytes[0]! % max;
}

function generateInitialPassword(): string {
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
    throw new Error("Secure password generation is unavailable in this browser.");
  }

  const groups = [
    "abcdefghijkmnopqrstuvwxyz",
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "23456789",
    "!@#$%^&*()-_=+",
  ];
  const alphabet = groups.join("");
  const characters = groups.map((group) => group[secureRandomIndex(group.length)]!);
  while (characters.length < 24) characters.push(alphabet[secureRandomIndex(alphabet.length)]!);
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const other = secureRandomIndex(index + 1);
    [characters[index], characters[other]] = [characters[other]!, characters[index]!];
  }
  return characters.join("");
}

function createIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function cloneFormDefinition(definition: InvoiceFormDefinition): InvoiceFormDefinition {
  return {
    sections: definition.sections.map((section) => ({ ...section })),
    coreFields: definition.coreFields.map((field) => ({ ...field })),
    customFields: definition.customFields.map((field) => ({
      ...field,
      options: field.options ? [...field.options] : undefined,
      validation: { ...field.validation },
    })),
  };
}

function defaultValues(
  platform: PlatformSettings = PLATFORM_DEFAULTS,
  invoiceForm: InvoiceFormDefinition = DEFAULT_INVOICE_FORM
): OnboardingInput {
  return {
    name: "",
    slug: "",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
    settings: {
      general: {
        ...platform.general,
        appName: "New company",
        legalName: "",
        supportEmail: "",
        supportPhone: "",
        website: "",
        address: "",
        salesTaxRegistrationNo: "",
        ntn: "",
      },
      branding: { ...platform.branding, logoUrl: "" },
      regional: { ...platform.regional },
      tax: { ...platform.tax },
      invoice: { ...platform.invoice },
    },
    invoiceForm: cloneFormDefinition(invoiceForm),
    templateFontFamily: TEMPLATE_FONT_FAMILIES[0],
  };
}

function textError(message: unknown): string | undefined {
  return typeof message === "string" ? message : undefined;
}

function getFieldLabel(
  definition: { coreFields: Array<{ key: string; label: string }> },
  key: string
): string {
  return definition.coreFields.find((field) => field.key === key)?.label ?? key;
}

export function CompanyOnboardingWizard({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (result: CompanyOnboardingResult, generatedPassword?: string) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [defaultsLoaded, setDefaultsLoaded] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const didInitialize = useRef(false);
  const stepContentRef = useRef<HTMLDivElement>(null);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [idempotencyAttempt, setIdempotencyAttempt] = useState<{
    fingerprint: string;
    key: string;
  } | null>(null);

  const platformQuery = useQuery({
    queryKey: queryKeys.settings.platform,
    queryFn: () =>
      apiClient
        .get<{ settings: PlatformSettings }>("/admin/settings")
        .then((result) => result.settings),
    enabled: open,
  });

  const formQuery = useQuery({
    queryKey: queryKeys.invoiceForm.platformDefinition,
    queryFn: async () => {
      const response = await apiClient.get<unknown>("/admin/forms/invoice");
      const parsed = invoiceFormSettingsResponseSchema.safeParse(response);
      if (!parsed.success) {
        throw new ApiClientError(
          "The platform form response was incomplete. Please retry or contact support.",
          "INVALID_RESPONSE"
        );
      }
      return parsed.data.form.definition;
    },
    enabled: open,
  });

  const form = useForm<OnboardingInput, unknown, OnboardingOutput>({
    resolver: zodResolver(tenantOnboardingSchema),
    defaultValues: defaultValues(),
    mode: "onTouched",
    reValidateMode: "onChange",
  });
  const { reset } = form;

  useEffect(() => {
    stepContentRef.current?.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    if (!open) {
      didInitialize.current = false;
      setDefaultsLoaded(false);
      setStep(0);
      reset(defaultValues());
      return;
    }

    if (didInitialize.current || !platformQuery.data || !formQuery.data) return;
    reset(defaultValues(platformQuery.data, formQuery.data));
    didInitialize.current = true;
    setDefaultsLoaded(true);
  }, [open, platformQuery.data, formQuery.data, reset]);

  const createMutation = useMutation({
    mutationFn: ({ payload, idempotencyKey }: CreateVariables) =>
      apiClient.postIdempotent<CompanyOnboardingResult>(
        "/admin/tenants/onboard",
        payload,
        idempotencyKey
      ),
    onSuccess: (result, variables) => {
      toast({ title: "Company onboarded", description: result.tenant.name });
      void queryClient.invalidateQueries({ queryKey: ["tenants"] });
      setGeneratedPassword(null);
      setIdempotencyAttempt(null);
      onCreated(result, variables.generatedPassword);
    },
  });

  const values = useWatch({ control: form.control }) as OnboardingDisplay;
  const configuredOptionalFields = values.invoiceForm.coreFields.filter(
    (field) => !["customer", "invoiceDate"].includes(field.key) && field.visible
  );

  async function goNext() {
    const currentFields = STEP_FIELDS[step] ?? [];
    const valid = await form.trigger(currentFields, { shouldFocus: true });
    if (valid) setStep((current) => Math.min(current + 1, STEP_META.length - 1));
  }

  function goBack() {
    setStep((current) => Math.max(current - 1, 0));
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && createMutation.isPending) return;
    if (!nextOpen) {
      createMutation.reset();
      setGeneratedPassword(null);
      setIdempotencyAttempt(null);
      setGenerationError(null);
    }
    onOpenChange(nextOpen);
  }

  function setCoreFieldVisible(key: string, visible: boolean) {
    const current = form.getValues("invoiceForm.coreFields");
    form.setValue(
      "invoiceForm.coreFields",
      current.map((field) => (field.key === key ? { ...field, visible } : field)),
      { shouldDirty: true, shouldValidate: true }
    );
  }

  function submit(values: OnboardingOutput) {
    setGenerationError(null);
    try {
      const generated = values.adminPassword
        ? undefined
        : (generatedPassword ?? generateInitialPassword());
      if (generated) setGeneratedPassword(generated);
      const payload: OnboardingOutput = {
        ...values,
        adminPassword: values.adminPassword || generated,
        settings: {
          ...values.settings,
          general: { ...values.settings.general, appName: values.name },
        },
      };
      const fingerprint = JSON.stringify(payload);
      const attempt =
        idempotencyAttempt?.fingerprint === fingerprint
          ? idempotencyAttempt
          : { fingerprint, key: createIdempotencyKey() };
      if (attempt !== idempotencyAttempt) setIdempotencyAttempt(attempt);
      createMutation.mutate({
        payload,
        idempotencyKey: attempt.key,
        generatedPassword: generated,
      });
    } catch (error) {
      setGenerationError(
        error instanceof Error ? error.message : "Could not generate an initial password."
      );
    }
  }

  const loadingDefaults =
    open &&
    (platformQuery.isLoading || formQuery.isLoading || !defaultsLoaded) &&
    !platformQuery.isError &&
    !formQuery.isError;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex h-[min(92dvh,58rem)] w-[calc(100vw-2rem)] max-w-4xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b bg-background px-5 pb-4 pt-5 sm:px-8 sm:pt-6">
          <DialogHeader>
            <DialogTitle className="font-sans text-xl font-semibold tracking-tight text-balance">
              Set up a company workspace
            </DialogTitle>
            <DialogDescription>
              Configure the company, its first administrator, and invoice defaults in one guided
              setup.
            </DialogDescription>
          </DialogHeader>

          <div
            className="mt-4"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={STEP_META.length}
            aria-valuenow={step + 1}
            aria-label="Company onboarding progress"
          >
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                Step {step + 1} of {STEP_META.length}
              </span>
              <span className="text-muted-foreground">{STEP_META[step]?.label}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
                style={{ width: `${((step + 1) / STEP_META.length) * 100}%` }}
              />
            </div>
          </div>
          <p className="sr-only" aria-live="polite">
            Step {step + 1} of {STEP_META.length}: {STEP_META[step]?.label}
          </p>

          <ol
            className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2 sm:grid-cols-6"
            aria-label="Setup steps"
          >
            {STEP_META.map((item, index) => {
              const Icon = item.icon;
              const complete = index < step;
              const current = index === step;
              return (
                <li
                  key={item.label}
                  aria-current={current ? "step" : undefined}
                  className={`flex min-w-0 items-center gap-2 text-xs ${current ? "font-semibold text-primary" : complete ? "font-medium text-foreground" : "text-muted-foreground"}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${current ? "border-primary bg-primary/10" : complete ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}
                  >
                    {complete ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Icon className="h-3 w-3" aria-hidden="true" />
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                </li>
              );
            })}
          </ol>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(submit)}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            <div
              ref={stepContentRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-8 sm:py-6"
            >
              {loadingDefaults ? (
                <div role="status" className="space-y-4 py-12 text-center">
                  <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
                  <p className="text-sm text-muted-foreground">Loading platform defaults…</p>
                </div>
              ) : platformQuery.isError && !platformQuery.data ? (
                <QueryError
                  title="Couldn’t load platform defaults"
                  error={platformQuery.error}
                  onRetry={() => void platformQuery.refetch()}
                  isRetrying={platformQuery.isFetching}
                />
              ) : formQuery.isError && !formQuery.data ? (
                <QueryError
                  title="Couldn’t load the default invoice form"
                  error={formQuery.error}
                  onRetry={() => void formQuery.refetch()}
                  isRetrying={formQuery.isFetching}
                />
              ) : null}

              {defaultsLoaded ? (
                <>
                  <div className="min-h-[19rem]">
                    {step === 0 ? (
                      <section aria-labelledby="onboarding-step-title" className="space-y-5">
                        <div>
                          <h2 id="onboarding-step-title" className="text-base font-semibold">
                            Company and first administrator
                          </h2>
                          <p className="mt-1 text-sm text-muted-foreground">
                            The administrator can sign in as soon as this workspace is created.
                          </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field
                            label="Company name"
                            htmlFor="onboard-name"
                            required
                            error={textError(form.formState.errors.name?.message)}
                          >
                            <Input
                              id="onboard-name"
                              autoComplete="organization"
                              {...form.register("name")}
                              aria-invalid={Boolean(form.formState.errors.name)}
                            />
                          </Field>
                          <Field
                            label="Workspace slug"
                            htmlFor="onboard-slug"
                            hint="Optional. Leave blank to generate a unique slug from the company name."
                            error={textError(form.formState.errors.slug?.message)}
                          >
                            <Input
                              id="onboard-slug"
                              autoCapitalize="none"
                              spellCheck={false}
                              placeholder="northstar-studio"
                              {...form.register("slug")}
                              aria-invalid={Boolean(form.formState.errors.slug)}
                            />
                          </Field>
                        </div>
                        <div className="rounded-xl border bg-muted/20 p-4">
                          <div className="mb-3 flex items-start gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <CircleUserRound className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <p className="text-sm font-semibold">First company administrator</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                An initial administrator is required to finish onboarding.
                              </p>
                            </div>
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                              label="Administrator name"
                              htmlFor="onboard-admin-name"
                              required
                              error={textError(form.formState.errors.adminName?.message)}
                            >
                              <Input
                                id="onboard-admin-name"
                                autoComplete="name"
                                {...form.register("adminName")}
                                aria-invalid={Boolean(form.formState.errors.adminName)}
                              />
                            </Field>
                            <Field
                              label="Administrator email"
                              htmlFor="onboard-admin-email"
                              required
                              error={textError(form.formState.errors.adminEmail?.message)}
                            >
                              <Input
                                id="onboard-admin-email"
                                type="email"
                                autoComplete="email"
                                {...form.register("adminEmail")}
                                aria-invalid={Boolean(form.formState.errors.adminEmail)}
                              />
                            </Field>
                            <Field
                              label="Initial password"
                              htmlFor="onboard-admin-password"
                              hint="Leave blank to generate a one-time password securely in this browser and show it once after setup."
                              error={textError(form.formState.errors.adminPassword?.message)}
                              className="sm:col-span-2"
                            >
                              <Input
                                id="onboard-admin-password"
                                type="password"
                                autoComplete="new-password"
                                minLength={12}
                                {...form.register("adminPassword")}
                                aria-invalid={Boolean(form.formState.errors.adminPassword)}
                              />
                            </Field>
                          </div>
                        </div>
                      </section>
                    ) : null}

                    {step === 1 ? (
                      <section aria-labelledby="onboarding-step-title" className="space-y-5">
                        <div>
                          <h2 id="onboarding-step-title" className="text-base font-semibold">
                            Business profile
                          </h2>
                          <p className="mt-1 text-sm text-muted-foreground">
                            These details identify the seller on invoices and workspace settings.
                          </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field
                            label="Legal business name"
                            htmlFor="onboard-legal-name"
                            required
                            error={textError(
                              form.formState.errors.settings?.general?.legalName?.message
                            )}
                          >
                            <Input
                              id="onboard-legal-name"
                              autoComplete="organization"
                              {...form.register("settings.general.legalName")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.general?.legalName
                              )}
                            />
                          </Field>
                          <Field
                            label="Business support email"
                            htmlFor="onboard-support-email"
                            required
                            error={textError(
                              form.formState.errors.settings?.general?.supportEmail?.message
                            )}
                          >
                            <Input
                              id="onboard-support-email"
                              type="email"
                              autoComplete="email"
                              {...form.register("settings.general.supportEmail")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.general?.supportEmail
                              )}
                            />
                          </Field>
                          <Field
                            label="Phone"
                            htmlFor="onboard-support-phone"
                            error={textError(
                              form.formState.errors.settings?.general?.supportPhone?.message
                            )}
                          >
                            <Input
                              id="onboard-support-phone"
                              type="tel"
                              autoComplete="tel"
                              {...form.register("settings.general.supportPhone")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.general?.supportPhone
                              )}
                            />
                          </Field>
                          <Field
                            label="Website"
                            htmlFor="onboard-website"
                            hint="Include https://"
                            error={textError(
                              form.formState.errors.settings?.general?.website?.message
                            )}
                          >
                            <Input
                              id="onboard-website"
                              type="url"
                              autoComplete="url"
                              placeholder="https://example.com"
                              {...form.register("settings.general.website")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.general?.website
                              )}
                            />
                          </Field>
                          <Field
                            label="Business address"
                            htmlFor="onboard-address"
                            className="sm:col-span-2"
                            error={textError(
                              form.formState.errors.settings?.general?.address?.message
                            )}
                          >
                            <Textarea
                              id="onboard-address"
                              rows={3}
                              autoComplete="street-address"
                              {...form.register("settings.general.address")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.general?.address
                              )}
                            />
                          </Field>
                          <Field
                            label="Sales tax registration number"
                            htmlFor="onboard-tax-registration"
                            error={textError(
                              form.formState.errors.settings?.general?.salesTaxRegistrationNo
                                ?.message
                            )}
                          >
                            <Input
                              id="onboard-tax-registration"
                              {...form.register("settings.general.salesTaxRegistrationNo")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.general?.salesTaxRegistrationNo
                              )}
                            />
                          </Field>
                          <Field
                            label="Secondary tax ID / NTN"
                            htmlFor="onboard-ntn"
                            error={textError(form.formState.errors.settings?.general?.ntn?.message)}
                          >
                            <Input
                              id="onboard-ntn"
                              {...form.register("settings.general.ntn")}
                              aria-invalid={Boolean(form.formState.errors.settings?.general?.ntn)}
                            />
                          </Field>
                        </div>
                      </section>
                    ) : null}

                    {step === 2 ? (
                      <section aria-labelledby="onboarding-step-title" className="space-y-5">
                        <div>
                          <h2 id="onboarding-step-title" className="text-base font-semibold">
                            Regional and tax defaults
                          </h2>
                          <p className="mt-1 text-sm text-muted-foreground">
                            These defaults are applied to new invoices and products. Existing
                            records keep their saved values.
                          </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          <Field
                            label="Currency code"
                            htmlFor="onboard-currency-code"
                            required
                            hint="Three-letter ISO code, such as PKR or USD."
                            error={textError(
                              form.formState.errors.settings?.regional?.currencyCode?.message
                            )}
                          >
                            <Input
                              id="onboard-currency-code"
                              autoCapitalize="characters"
                              {...form.register("settings.regional.currencyCode", {
                                setValueAs: (value: string) => value.toUpperCase(),
                              })}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.regional?.currencyCode
                              )}
                            />
                          </Field>
                          <Field
                            label="Currency symbol"
                            htmlFor="onboard-currency-symbol"
                            required
                            error={textError(
                              form.formState.errors.settings?.regional?.currencySymbol?.message
                            )}
                          >
                            <Input
                              id="onboard-currency-symbol"
                              {...form.register("settings.regional.currencySymbol")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.regional?.currencySymbol
                              )}
                            />
                          </Field>
                          <Field
                            label="Locale"
                            htmlFor="onboard-locale"
                            required
                            hint="Example: en-PK"
                            error={textError(
                              form.formState.errors.settings?.regional?.locale?.message
                            )}
                          >
                            <Input
                              id="onboard-locale"
                              {...form.register("settings.regional.locale")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.regional?.locale
                              )}
                            />
                          </Field>
                          <Field
                            label="Date format"
                            htmlFor="onboard-date-format"
                            required
                            error={textError(
                              form.formState.errors.settings?.regional?.dateFormat?.message
                            )}
                          >
                            <select
                              id="onboard-date-format"
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                              {...form.register("settings.regional.dateFormat")}
                            >
                              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                            </select>
                          </Field>
                          <Field
                            label="Timezone"
                            htmlFor="onboard-timezone"
                            required
                            hint="Example: Asia/Karachi"
                            error={textError(
                              form.formState.errors.settings?.regional?.timezone?.message
                            )}
                          >
                            <Input
                              id="onboard-timezone"
                              {...form.register("settings.regional.timezone")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.regional?.timezone
                              )}
                            />
                          </Field>
                          <Field
                            label="Amount in words"
                            htmlFor="onboard-words-locale"
                            required
                            error={textError(
                              form.formState.errors.settings?.regional?.numberToWordsLocale?.message
                            )}
                          >
                            <select
                              id="onboard-words-locale"
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                              {...form.register("settings.regional.numberToWordsLocale")}
                            >
                              <option value="en">English</option>
                              <option value="en-PK">English (Pakistan)</option>
                              <option value="en-IN">English (India)</option>
                              <option value="en-US">English (US)</option>
                            </select>
                          </Field>
                        </div>
                        <div className="border-t pt-4">
                          <h3 className="mb-3 text-sm font-semibold">Tax defaults</h3>
                          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Field
                              label="Tax label"
                              htmlFor="onboard-tax-label"
                              required
                              error={textError(form.formState.errors.settings?.tax?.label?.message)}
                            >
                              <Input
                                id="onboard-tax-label"
                                {...form.register("settings.tax.label")}
                                aria-invalid={Boolean(form.formState.errors.settings?.tax?.label)}
                              />
                            </Field>
                            <Field
                              label="Short tax label"
                              htmlFor="onboard-tax-short-label"
                              required
                              error={textError(
                                form.formState.errors.settings?.tax?.shortLabel?.message
                              )}
                            >
                              <Input
                                id="onboard-tax-short-label"
                                {...form.register("settings.tax.shortLabel")}
                                aria-invalid={Boolean(
                                  form.formState.errors.settings?.tax?.shortLabel
                                )}
                              />
                            </Field>
                            <Field
                              label="Default tax rate (%)"
                              htmlFor="onboard-tax-rate"
                              required
                              hint="0–100. Applied to new products."
                              error={textError(
                                form.formState.errors.settings?.tax?.defaultRate?.message
                              )}
                            >
                              <Input
                                id="onboard-tax-rate"
                                type="number"
                                min={0}
                                max={100}
                                step="0.01"
                                {...form.register("settings.tax.defaultRate", {
                                  valueAsNumber: true,
                                })}
                                aria-invalid={Boolean(
                                  form.formState.errors.settings?.tax?.defaultRate
                                )}
                              />
                            </Field>
                            <Field
                              label="Tax registration label"
                              htmlFor="onboard-tax-reg-label"
                              required
                              error={textError(
                                form.formState.errors.settings?.tax?.registrationLabel?.message
                              )}
                            >
                              <Input
                                id="onboard-tax-reg-label"
                                {...form.register("settings.tax.registrationLabel")}
                                aria-invalid={Boolean(
                                  form.formState.errors.settings?.tax?.registrationLabel
                                )}
                              />
                            </Field>
                            <Field
                              label="Secondary ID label"
                              htmlFor="onboard-secondary-label"
                              required
                              error={textError(
                                form.formState.errors.settings?.tax?.secondaryIdLabel?.message
                              )}
                            >
                              <Input
                                id="onboard-secondary-label"
                                {...form.register("settings.tax.secondaryIdLabel")}
                                aria-invalid={Boolean(
                                  form.formState.errors.settings?.tax?.secondaryIdLabel
                                )}
                              />
                            </Field>
                            <label className="flex min-h-10 items-center gap-2 self-end text-sm">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-primary"
                                {...form.register("settings.tax.showTaxColumn")}
                              />
                              Show tax column on invoices
                            </label>
                          </div>
                        </div>
                      </section>
                    ) : null}

                    {step === 3 ? (
                      <section aria-labelledby="onboarding-step-title" className="space-y-5">
                        <div>
                          <h2 id="onboarding-step-title" className="text-base font-semibold">
                            Brand and documents
                          </h2>
                          <p className="mt-1 text-sm text-muted-foreground">
                            The invoice template starts from the platform design and uses this
                            company’s colors.
                          </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field
                            label="Company logo URL"
                            htmlFor="onboard-logo-url"
                            hint="Optional HTTPS image URL. Use a trusted, stable image host."
                            error={textError(
                              form.formState.errors.settings?.branding?.logoUrl?.message
                            )}
                            className="sm:col-span-2"
                          >
                            <Input
                              id="onboard-logo-url"
                              type="url"
                              placeholder="https://example.com/logo.png"
                              {...form.register("settings.branding.logoUrl")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.branding?.logoUrl
                              )}
                            />
                          </Field>
                          <Field
                            label="Primary brand color"
                            htmlFor="onboard-primary-color"
                            hint="Used for invoice headings and totals."
                            error={textError(
                              form.formState.errors.settings?.branding?.primaryColor?.message
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <Input
                                id="onboard-primary-color"
                                type="color"
                                className="h-11 w-14 cursor-pointer p-1"
                                {...form.register("settings.branding.primaryColor")}
                              />
                              <span className="font-mono text-xs uppercase text-muted-foreground">
                                {values.settings.branding.primaryColor}
                              </span>
                            </div>
                          </Field>
                          <Field
                            label="Accent color"
                            htmlFor="onboard-accent-color"
                            hint="Used for highlights in the invoice template."
                            error={textError(
                              form.formState.errors.settings?.branding?.accentColor?.message
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <Input
                                id="onboard-accent-color"
                                type="color"
                                className="h-11 w-14 cursor-pointer p-1"
                                {...form.register("settings.branding.accentColor")}
                              />
                              <span className="font-mono text-xs uppercase text-muted-foreground">
                                {values.settings.branding.accentColor}
                              </span>
                            </div>
                          </Field>
                          <div className="rounded-lg border bg-muted/20 p-3 sm:col-span-2">
                            <h3 className="text-sm font-semibold">Document typography</h3>
                            <p className="mb-0 mt-1 text-xs text-muted-foreground">
                              Manrope keeps invoice details and figures clear. Instrument Serif
                              gives the invoice title a refined editorial accent.
                            </p>
                          </div>
                          <Field
                            label="Invoice footer"
                            htmlFor="onboard-invoice-footer"
                            hint="Shown at the bottom of printed invoices."
                            error={textError(
                              form.formState.errors.settings?.branding?.invoiceFooter?.message
                            )}
                            className="sm:col-span-2"
                          >
                            <Textarea
                              id="onboard-invoice-footer"
                              rows={2}
                              {...form.register("settings.branding.invoiceFooter")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.branding?.invoiceFooter
                              )}
                            />
                          </Field>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-background p-4">
                          <span
                            className="h-10 w-10 rounded-lg border"
                            style={{ backgroundColor: values.settings.branding.primaryColor }}
                            aria-hidden="true"
                          />
                          <span
                            className="h-10 w-10 rounded-lg border"
                            style={{ backgroundColor: values.settings.branding.accentColor }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">Invoice brand preview</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              The active platform invoice template will be copied and recolored for
                              this workspace.
                            </p>
                          </div>
                          <FileText className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                        </div>
                      </section>
                    ) : null}

                    {step === 4 ? (
                      <section aria-labelledby="onboarding-step-title" className="space-y-5">
                        <div>
                          <h2 id="onboarding-step-title" className="text-base font-semibold">
                            Invoice defaults and form
                          </h2>
                          <p className="mt-1 text-sm text-muted-foreground">
                            Set numbering and defaults, then choose which optional fields the
                            invoice form shows.
                          </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          <Field
                            label="Invoice number prefix"
                            htmlFor="onboard-invoice-prefix"
                            hint="Letters, numbers, and dashes."
                            error={textError(
                              form.formState.errors.settings?.invoice?.prefix?.message
                            )}
                          >
                            <Input
                              id="onboard-invoice-prefix"
                              {...form.register("settings.invoice.prefix")}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.invoice?.prefix
                              )}
                            />
                          </Field>
                          <Field
                            label="Sequence padding"
                            htmlFor="onboard-invoice-padding"
                            hint="1–10 digits."
                            error={textError(
                              form.formState.errors.settings?.invoice?.padding?.message
                            )}
                          >
                            <Input
                              id="onboard-invoice-padding"
                              type="number"
                              min={1}
                              max={10}
                              step={1}
                              {...form.register("settings.invoice.padding", {
                                valueAsNumber: true,
                              })}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.invoice?.padding
                              )}
                            />
                          </Field>
                          <Field
                            label="Sequence reset"
                            htmlFor="onboard-reset-policy"
                            error={textError(
                              form.formState.errors.settings?.invoice?.resetPolicy?.message
                            )}
                          >
                            <select
                              id="onboard-reset-policy"
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                              {...form.register("settings.invoice.resetPolicy")}
                            >
                              <option value="never">Never</option>
                              <option value="monthly">Monthly</option>
                              <option value="yearly">Yearly</option>
                            </select>
                          </Field>
                          <Field
                            label="Default due days"
                            htmlFor="onboard-due-days"
                            hint="0–365 days."
                            error={textError(
                              form.formState.errors.settings?.invoice?.dueDays?.message
                            )}
                          >
                            <Input
                              id="onboard-due-days"
                              type="number"
                              min={0}
                              max={365}
                              step={1}
                              {...form.register("settings.invoice.dueDays", {
                                valueAsNumber: true,
                              })}
                              aria-invalid={Boolean(
                                form.formState.errors.settings?.invoice?.dueDays
                              )}
                            />
                          </Field>
                          <Field
                            label="Default payment terms"
                            htmlFor="onboard-terms"
                            className="sm:col-span-2 lg:col-span-3"
                            error={textError(
                              form.formState.errors.settings?.invoice?.terms?.message
                            )}
                          >
                            <Textarea
                              id="onboard-terms"
                              rows={2}
                              {...form.register("settings.invoice.terms")}
                              aria-invalid={Boolean(form.formState.errors.settings?.invoice?.terms)}
                            />
                          </Field>
                          <Field
                            label="Default invoice notes"
                            htmlFor="onboard-notes"
                            className="sm:col-span-2 lg:col-span-3"
                            error={textError(
                              form.formState.errors.settings?.invoice?.notes?.message
                            )}
                          >
                            <Textarea
                              id="onboard-notes"
                              rows={2}
                              {...form.register("settings.invoice.notes")}
                              aria-invalid={Boolean(form.formState.errors.settings?.invoice?.notes)}
                            />
                          </Field>
                        </div>

                        <label className="flex items-start gap-2 rounded-lg border p-3 text-sm">
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 accent-primary"
                            {...form.register("settings.invoice.publicLinksEnabled")}
                          />
                          <span>
                            <span className="block font-medium">Allow public invoice links</span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              Anyone with a valid invoice link can view that issued invoice.
                            </span>
                          </span>
                        </label>

                        <div className="rounded-xl border p-4">
                          <h3 className="text-sm font-semibold">Optional invoice fields</h3>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Customer and invoice date remain required. You can adjust these fields
                            and add custom fields later.
                          </p>
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            {["dueDate", "reference", "notes", "terms"].map((key) => {
                              const field = values.invoiceForm.coreFields.find(
                                (item) => item.key === key
                              );
                              return (
                                <label
                                  key={key}
                                  className={`flex items-center gap-2 rounded-md border px-3 py-2.5 text-sm ${field ? "" : "opacity-60"}`}
                                >
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4 accent-primary"
                                    checked={Boolean(field?.visible)}
                                    disabled={!field}
                                    onChange={(event) =>
                                      setCoreFieldVisible(key, event.target.checked)
                                    }
                                  />
                                  <span>
                                    {field
                                      ? getFieldLabel(values.invoiceForm, key)
                                      : `${key} (not in platform form)`}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </section>
                    ) : null}

                    {step === 5 ? (
                      <section aria-labelledby="onboarding-step-title" className="space-y-5">
                        <div>
                          <h2 id="onboarding-step-title" className="text-base font-semibold">
                            Review company setup
                          </h2>
                          <p className="mt-1 text-sm text-muted-foreground">
                            Check the workspace details before creating the company and its first
                            administrator.
                          </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-xl border bg-background p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Company
                            </h3>
                            <p className="mt-2 font-semibold">{values.name || "Company name"}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {typeof values.slug === "string" && values.slug
                                ? values.slug
                                : "Unique workspace URL generated from the name"}
                            </p>
                            <p className="mt-3 text-sm">
                              {values.settings.general.legalName || "Legal name not set"}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {values.settings.general.supportEmail || "Support email not set"}
                            </p>
                          </div>
                          <div className="rounded-xl border bg-background p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Administrator
                            </h3>
                            <p className="mt-2 font-semibold">{values.adminName || "Admin name"}</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {values.adminEmail || "Admin email"}
                            </p>
                            <p className="mt-3 text-xs text-muted-foreground">
                              {values.adminPassword
                                ? "Password entered; the administrator must change it at first sign-in."
                                : "A one-time password will be generated in this browser and shown once after creation."}
                            </p>
                          </div>
                          <div className="rounded-xl border bg-background p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Regional and tax
                            </h3>
                            <p className="mt-2 font-semibold">
                              {values.settings.regional.currencyCode} (
                              {values.settings.regional.currencySymbol}) ·{" "}
                              {values.settings.regional.locale}
                            </p>
                            <p className="mt-1 text-sm">
                              {values.settings.tax.label}: {values.settings.tax.defaultRate}%
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {values.settings.regional.dateFormat} ·{" "}
                              {values.settings.regional.timezone}
                            </p>
                          </div>
                          <div className="rounded-xl border bg-background p-4">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Invoice defaults
                            </h3>
                            <p className="mt-2 font-semibold">
                              {values.settings.invoice.prefix || "No prefix"} ·{" "}
                              {values.settings.invoice.resetPolicy} reset
                            </p>
                            <p className="mt-1 text-sm">
                              {configuredOptionalFields.map((field) => field.label).join(", ") ||
                                "No optional invoice fields"}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Company colors will be applied to a copy of the active platform
                              template.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
                          <FileText
                            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            The company, initial admin, five settings sections, invoice form, and
                            branded invoice template are saved together through the platform
                            onboarding endpoint. The admin receives company access and must change
                            their password on first sign-in.
                          </p>
                        </div>
                      </section>
                    ) : null}
                  </div>
                </>
              ) : null}
            </div>

            <footer className="shrink-0 border-t bg-background px-5 py-3 sm:px-8 sm:py-4">
              {generationError || createMutation.error ? (
                <div role="alert" className="mb-3">
                  <FormError
                    message={
                      generationError ??
                      (createMutation.error instanceof ApiClientError
                        ? createMutation.error.message
                        : "Could not complete company onboarding. Try again.")
                    }
                  />
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleOpenChange(false)}
                  disabled={createMutation.isPending}
                >
                  Cancel
                </Button>
                <div className="flex items-center gap-2">
                  {step > 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={goBack}
                      disabled={createMutation.isPending}
                    >
                      Back
                    </Button>
                  ) : null}
                  {step < STEP_META.length - 1 ? (
                    <Button
                      type="button"
                      onClick={() => void goNext()}
                      disabled={createMutation.isPending || !defaultsLoaded}
                    >
                      Continue
                    </Button>
                  ) : (
                    <Button type="submit" disabled={createMutation.isPending || !defaultsLoaded}>
                      {createMutation.isPending
                        ? "Creating workspace…"
                        : "Create company workspace"}
                    </Button>
                  )}
                </div>
              </div>
            </footer>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

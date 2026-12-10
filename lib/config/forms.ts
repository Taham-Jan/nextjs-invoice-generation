/**
 * Dynamic form definitions.
 *
 * Core integrity fields (customer, invoice date, line items) are always
 * required and cannot be disabled. Their label/order/visibility can be
 * configured. Additional custom fields support safe validation presets only —
 * arbitrary regular expressions are never executed.
 */

export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "currency",
  "date",
  "select",
  "multiselect",
  "checkbox",
  "email",
  "phone",
  "url",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

export const VALIDATION_PRESETS = [
  "none",
  "email",
  "phone",
  "url",
  "taxId",
  "alphanumeric",
  "letters",
  "numbers",
  "alphanumericDash",
] as const;

export type ValidationPreset = (typeof VALIDATION_PRESETS)[number];

export interface FieldValidationConfig {
  preset: ValidationPreset;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
}

export interface CustomFieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  section: string;
  order: number;
  required: boolean;
  visible: boolean;
  placeholder?: string;
  helpText?: string;
  defaultValue?: string | number | boolean;
  options?: string[];
  width: "full" | "half" | "third";
  validation: FieldValidationConfig;
}

export const CORE_INVOICE_FIELDS = [
  "invoiceDate",
  "dueDate",
  "customer",
  "notes",
  "terms",
  "reference",
] as const;

export type CoreInvoiceFieldKey = (typeof CORE_INVOICE_FIELDS)[number];

export interface CoreFieldConfig {
  key: CoreInvoiceFieldKey;
  label: string;
  section: string;
  order: number;
  required: boolean;
  visible: boolean;
}

export interface FormSection {
  key: string;
  label: string;
  order: number;
  description?: string;
}

export interface InvoiceFormDefinition {
  sections: FormSection[];
  coreFields: CoreFieldConfig[];
  customFields: CustomFieldDefinition[];
}

export const DEFAULT_INVOICE_FORM: InvoiceFormDefinition = {
  sections: [
    { key: "details", label: "Invoice details", order: 1 },
    { key: "notes", label: "Notes & terms", order: 2 },
  ],
  coreFields: [
    { key: "invoiceDate", label: "Invoice date", section: "details", order: 1, required: true, visible: true },
    { key: "dueDate", label: "Due date", section: "details", order: 2, required: false, visible: true },
    { key: "customer", label: "Bill to", section: "details", order: 3, required: true, visible: true },
    { key: "reference", label: "Reference", section: "details", order: 4, required: false, visible: true },
    { key: "notes", label: "Notes", section: "notes", order: 1, required: false, visible: true },
    { key: "terms", label: "Terms", section: "notes", order: 2, required: false, visible: true },
  ],
  customFields: [],
};

export const DEFAULT_CUSTOMER_FORM = {
  sections: [{ key: "details", label: "Customer details", order: 1 }],
  coreFields: [
    { key: "name", label: "Customer name", section: "details", order: 1, required: true, visible: true },
    { key: "address", label: "Address", section: "details", order: 2, required: true, visible: true },
    { key: "salesTaxRegistrationNo", label: "Sales Tax Reg. No.", section: "details", order: 3, required: false, visible: true },
    { key: "ntn", label: "NTN", section: "details", order: 4, required: false, visible: true },
    { key: "email", label: "Email", section: "details", order: 5, required: false, visible: true },
    { key: "phone", label: "Phone", section: "details", order: 6, required: false, visible: true },
  ],
  customFields: [],
} as const;

export const DEFAULT_PRODUCT_FORM = {
  sections: [{ key: "details", label: "Product details", order: 1 }],
  coreFields: [
    { key: "name", label: "Product name", section: "details", order: 1, required: true, visible: true },
    { key: "description", label: "Description", section: "details", order: 2, required: false, visible: true },
    { key: "rate", label: "Rate", section: "details", order: 3, required: true, visible: true },
    { key: "gstPercent", label: "Tax percent", section: "details", order: 4, required: true, visible: true },
  ],
  customFields: [],
} as const;

export const FORM_KINDS = ["invoice", "customer", "product"] as const;
export type FormKind = (typeof FORM_KINDS)[number];

export const PRESET_PATTERNS: Record<ValidationPreset, RegExp | null> = {
  none: null,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  phone: /^\+?[0-9][0-9\s()-]{5,24}$/,
  url: /^https?:\/\/[^\s]+$/i,
  taxId: /^[A-Za-z0-9][A-Za-z0-9\-/]{1,49}$/,
  alphanumeric: /^[A-Za-z0-9]+$/,
  letters: /^[A-Za-z]+$/,
  numbers: /^[0-9]+$/,
  alphanumericDash: /^[A-Za-z0-9-]+$/,
};

export const FIELD_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;

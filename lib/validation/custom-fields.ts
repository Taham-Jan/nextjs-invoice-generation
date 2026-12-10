import {
  PRESET_PATTERNS,
  type CustomFieldDefinition,
  type FieldType,
} from "@/lib/config/forms";
import { ValidationError } from "@/lib/errors/api-errors";

export type CustomFieldValues = Record<string, unknown>;

function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

function coerceNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function validateField(field: CustomFieldDefinition, raw: unknown): unknown {
  if (isEmpty(raw)) {
    if (field.required) {
      throw new ValidationError(`${field.label} is required`, [
        { field: field.key, message: "Required" },
      ]);
    }
    return undefined;
  }

  const fail = (message: string): never => {
    throw new ValidationError(`${field.label}: ${message}`, [
      { field: field.key, message },
    ]);
  };

  const numericTypes: FieldType[] = ["number", "currency"];
  if (numericTypes.includes(field.type)) {
    const number = coerceNumber(raw);
    if (number === null) fail("must be a number");
    const value = number as number;
    if (field.validation.min !== undefined && value < field.validation.min) {
      fail(`must be at least ${field.validation.min}`);
    }
    if (field.validation.max !== undefined && value > field.validation.max) {
      fail(`must be at most ${field.validation.max}`);
    }
    return value;
  }

  if (field.type === "checkbox") {
    return raw === true || raw === "true" || raw === 1 || raw === "1";
  }

  if (field.type === "multiselect") {
    const values = Array.isArray(raw) ? raw : [raw];
    const allowed = new Set(field.options ?? []);
    const normalized = values.map((value) => String(value));
    if (normalized.some((value) => !allowed.has(value))) {
      fail("contains an invalid option");
    }
    return normalized;
  }

  if (field.type === "select") {
    const value = String(raw);
    if (field.options && !field.options.includes(value)) fail("is not a valid option");
    return value;
  }

  const value = String(raw);
  if (field.validation.minLength !== undefined && value.length < field.validation.minLength) {
    fail(`must be at least ${field.validation.minLength} characters`);
  }
  if (field.validation.maxLength !== undefined && value.length > field.validation.maxLength) {
    fail(`must be at most ${field.validation.maxLength} characters`);
  }
  if (value.length > 2000) fail("is too long");

  const pattern = field.validation.preset === "none" ? null : PRESET_PATTERNS[field.validation.preset];
  if (pattern && !pattern.test(value)) fail("has an invalid format");

  const emailPattern = PRESET_PATTERNS.email;
  const urlPattern = PRESET_PATTERNS.url;
  const phonePattern = PRESET_PATTERNS.phone;
  if (field.type === "email" && emailPattern && !emailPattern.test(value)) fail("must be a valid email");
  if (field.type === "url" && urlPattern && !urlPattern.test(value)) fail("must be a valid URL");
  if (field.type === "phone" && phonePattern && !phonePattern.test(value)) fail("must be a valid phone number");

  return value;
}

/**
 * Validate and normalize custom fields against the active form definition.
 * Unknown keys are stripped so clients cannot smuggle arbitrary data in.
 */
export function validateCustomFields(
  definitions: CustomFieldDefinition[],
  values: CustomFieldValues | undefined
): CustomFieldValues {
  const input = values ?? {};
  const output: CustomFieldValues = {};

  for (const field of definitions) {
    if (!field.visible) continue;
    const result = validateField(field, input[field.key]);
    if (result !== undefined) output[field.key] = result;
  }

  return output;
}

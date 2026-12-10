import { z } from "zod";
import { CORE_INVOICE_FIELDS, FIELD_KEY_PATTERN, FIELD_TYPES, VALIDATION_PRESETS } from "@/lib/config/forms";

const fieldKey = z.string().trim().regex(FIELD_KEY_PATTERN, "Invalid field key");

export const validationConfigSchema = z.object({
  preset: z.enum(VALIDATION_PRESETS),
  minLength: z.number().int().min(0).max(5000).optional(),
  maxLength: z.number().int().min(1).max(5000).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
});

export const customFieldSchema = z.object({
  key: fieldKey,
  label: z.string().trim().min(1).max(120),
  type: z.enum(FIELD_TYPES),
  section: fieldKey,
  order: z.number().int().min(0).max(999),
  required: z.boolean(),
  visible: z.boolean(),
  placeholder: z.string().trim().max(200).optional(),
  helpText: z.string().trim().max(500).optional(),
  defaultValue: z.union([z.string().max(500), z.number(), z.boolean()]).optional(),
  options: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
  width: z.enum(["full", "half", "third"]).default("full"),
  validation: validationConfigSchema.default({ preset: "none" }),
});

export const coreFieldSchema = z.object({
  key: z.enum(CORE_INVOICE_FIELDS),
  label: z.string().trim().min(1).max(120),
  section: fieldKey,
  order: z.number().int().min(0).max(999),
  required: z.boolean(),
  visible: z.boolean(),
});

export const formSectionSchema = z.object({
  key: fieldKey,
  label: z.string().trim().min(1).max(120),
  order: z.number().int().min(0).max(999),
  description: z.string().trim().max(300).optional(),
});

export const formDefinitionSchema = z
  .object({
    sections: z.array(formSectionSchema).min(1).max(20),
    coreFields: z.array(coreFieldSchema).max(20),
    customFields: z.array(customFieldSchema).max(50),
  })
  .superRefine((value, ctx) => {
    const sectionKeys = new Set(value.sections.map((section) => section.key));
    if (sectionKeys.size !== value.sections.length) {
      ctx.addIssue({ code: "custom", message: "Section keys must be unique" });
    }

    const fieldKeys = new Set<string>();
    for (const field of value.customFields) {
      if (fieldKeys.has(field.key)) {
        ctx.addIssue({ code: "custom", message: `Duplicate field key: ${field.key}` });
      }
      fieldKeys.add(field.key);
      if (!sectionKeys.has(field.section)) {
        ctx.addIssue({ code: "custom", message: `Unknown section for field ${field.key}` });
      }
    }

    const coreKeys = new Set<string>();
    for (const field of value.coreFields) {
      if (coreKeys.has(field.key)) {
        ctx.addIssue({ code: "custom", message: `Duplicate core field: ${field.key}` });
      }
      coreKeys.add(field.key);
      if (!sectionKeys.has(field.section)) {
        ctx.addIssue({ code: "custom", message: `Unknown section for core field ${field.key}` });
      }
    }

    // Core integrity fields may never be hidden or made optional.
    const requiredCore: string[] = ["customer", "invoiceDate"];
    for (const key of requiredCore) {
      const field = value.coreFields.find((item) => item.key === key);
      if (!field || !field.visible || !field.required) {
        ctx.addIssue({
          code: "custom",
          message: `Core field "${key}" must remain visible and required`,
        });
      }
    }
  });

export const createFormSchema = z.object({
  kind: z.literal("invoice"),
  name: z.string().trim().min(1).max(120),
  definition: formDefinitionSchema,
});

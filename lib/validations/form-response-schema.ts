import { z } from "zod";
import { formDefinitionSchema } from "@/lib/validations/form-schema";

export const invoiceFormSettingsResponseSchema = z.object({
  form: z.object({
    id: z.string().nullable(),
    version: z.number().int().positive(),
    name: z.string().min(1),
    definition: formDefinitionSchema,
    isDefault: z.boolean(),
  }),
  versions: z.array(
    z.object({
      _id: z.string(),
      version: z.number().int().positive(),
      name: z.string(),
      isActive: z.boolean(),
      createdAt: z.string(),
    })
  ),
});

export type InvoiceFormSettingsResponse = z.infer<typeof invoiceFormSettingsResponseSchema>;

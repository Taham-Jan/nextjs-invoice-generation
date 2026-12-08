import { z } from 'zod';

/**
 * Zod schema for a line item input
 * Validates product selection and quantity
 */
export const lineItemSchema = z.object({
  productId: z
    .string()
    .min(1, 'Product is required'),
  quantity: z
    .number()
    .int('Quantity must be an integer')
    .positive('Quantity must be a positive integer')
    .min(1, 'Quantity must be at least 1')
});

/**
 * Zod schema for creating an invoice
 * Validates invoice date, company, and line items
 */
export const createInvoiceSchema = z.object({
  invoiceDate: z
    .string()
    .regex(
      /^\d{2}\/\d{2}\/\d{4}$/,
      'Date must be in DD/MM/YYYY format'
    ),
  companyId: z
    .string()
    .min(1, 'Company is required'),
  lineItems: z
    .array(lineItemSchema)
    .min(1, 'At least one line item is required')
    .max(100, 'Cannot exceed 100 line items')
});

/**
 * TypeScript types inferred from Zod schemas
 */
export type LineItemInput = z.infer<typeof lineItemSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

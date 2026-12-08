import { z } from 'zod';

/**
 * Zod schema for creating a product
 * Validates all required fields for product creation
 */
export const createProductSchema = z.object({
  name: z
    .string()
    .min(1, 'Product name is required')
    .trim(),
  description: z
    .string()
    .trim()
    .optional(),
  rate: z
    .number()
    .positive('Rate must be positive')
    .min(0.01, 'Rate must be at least 0.01'),
  gstPercent: z
    .number()
    .min(0, 'GST percent cannot be negative')
    .max(100, 'GST percent cannot exceed 100')
    .optional()
    .default(18)
});

/**
 * Zod schema for updating a product
 * All fields are optional for partial updates
 */
export const updateProductSchema = z.object({
  name: z
    .string()
    .min(1, 'Product name cannot be empty')
    .trim()
    .optional(),
  description: z
    .string()
    .trim()
    .optional(),
  rate: z
    .number()
    .positive('Rate must be positive')
    .min(0.01, 'Rate must be at least 0.01')
    .optional(),
  gstPercent: z
    .number()
    .min(0, 'GST percent cannot be negative')
    .max(100, 'GST percent cannot exceed 100')
    .optional(),
  isActive: z
    .boolean()
    .optional()
});

/**
 * TypeScript types inferred from Zod schemas
 */
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

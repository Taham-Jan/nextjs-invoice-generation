import { z } from 'zod';

/**
 * Zod schema for creating a company
 * Validates all required fields for company creation
 */
export const createCompanySchema = z.object({
  name: z
    .string()
    .min(1, 'Company name is required')
    .trim(),
  address: z
    .string()
    .min(1, 'Address is required')
    .trim(),
  salesTaxRegistrationNo: z
    .string()
    .min(1, 'Sales tax registration number is required')
    .trim(),
  ntn: z
    .string()
    .min(1, 'NTN is required')
    .trim()
});

/**
 * Zod schema for updating a company
 * All fields are optional for partial updates
 */
export const updateCompanySchema = z.object({
  name: z
    .string()
    .min(1, 'Company name cannot be empty')
    .trim()
    .optional(),
  address: z
    .string()
    .min(1, 'Address cannot be empty')
    .trim()
    .optional(),
  salesTaxRegistrationNo: z
    .string()
    .min(1, 'Sales tax registration number cannot be empty')
    .trim()
    .optional(),
  ntn: z
    .string()
    .min(1, 'NTN cannot be empty')
    .trim()
    .optional(),
  isActive: z
    .boolean()
    .optional()
});

/**
 * TypeScript types inferred from Zod schemas
 */
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;

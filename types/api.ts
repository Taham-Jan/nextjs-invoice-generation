import { Company, CreateCompanyInput, UpdateCompanyInput } from './company';
import { Product, CreateProductInput, UpdateProductInput } from './product';
import { Invoice, CreateInvoiceInput } from './invoice';

/**
 * Generic API error response
 */
export interface ApiErrorResponse {
  error: string;
  message?: string;
  details?: any;
}

/**
 * Generic API success response
 */
export interface ApiSuccessResponse {
  success: boolean;
  message?: string;
}

// ============================================
// Company API Types
// ============================================

/**
 * GET /api/companies response
 */
export interface GetCompaniesResponse {
  companies: Company[];
}

/**
 * GET /api/companies query parameters
 */
export interface GetCompaniesQuery {
  active?: string; // "true" or "false"
}

/**
 * POST /api/companies request body
 */
export type CreateCompanyRequest = CreateCompanyInput;

/**
 * POST /api/companies response
 */
export interface CreateCompanyResponse {
  company: Company;
}

/**
 * GET /api/companies/[id] response
 */
export interface GetCompanyResponse {
  company: Company;
}

/**
 * PUT /api/companies/[id] request body
 */
export type UpdateCompanyRequest = UpdateCompanyInput;

/**
 * PUT /api/companies/[id] response
 */
export interface UpdateCompanyResponse {
  company: Company;
}

/**
 * DELETE /api/companies/[id] response
 */
export type DeleteCompanyResponse = ApiSuccessResponse

// ============================================
// Product API Types
// ============================================

/**
 * GET /api/products response
 */
export interface GetProductsResponse {
  products: Product[];
}

/**
 * GET /api/products query parameters
 */
export interface GetProductsQuery {
  active?: string; // "true" or "false"
}

/**
 * POST /api/products request body
 */
export type CreateProductRequest = CreateProductInput;

/**
 * POST /api/products response
 */
export interface CreateProductResponse {
  product: Product;
}

/**
 * GET /api/products/[id] response
 */
export interface GetProductResponse {
  product: Product;
}

/**
 * PUT /api/products/[id] request body
 */
export type UpdateProductRequest = UpdateProductInput;

/**
 * PUT /api/products/[id] response
 */
export interface UpdateProductResponse {
  product: Product;
}

/**
 * DELETE /api/products/[id] response
 */
export type DeleteProductResponse = ApiSuccessResponse

// ============================================
// Invoice API Types
// ============================================

/**
 * GET /api/invoices response
 */
export interface GetInvoicesResponse {
  invoices: Invoice[];
  total: number;
  page: number;
  limit: number;
}

/**
 * GET /api/invoices query parameters
 */
export interface GetInvoicesQuery {
  page?: string;
  limit?: string;
  companyId?: string;
}

/**
 * POST /api/invoices request body
 */
export type CreateInvoiceRequest = CreateInvoiceInput;

/**
 * POST /api/invoices response
 */
export interface CreateInvoiceResponse {
  invoice: Invoice;
}

/**
 * GET /api/invoices/[id] response
 */
export interface GetInvoiceResponse {
  invoice: Invoice;
}

// ============================================
// Counter API Types
// ============================================

/**
 * POST /api/counter/next request body
 */
export interface GetNextCounterRequest {
  name: string;
}

/**
 * POST /api/counter/next response
 */
export interface GetNextCounterResponse {
  nextValue: number;
}

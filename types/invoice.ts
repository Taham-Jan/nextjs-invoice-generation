import { Types } from 'mongoose';

/**
 * Line item type for client-side use
 * Represents a single product line in an invoice
 */
export interface LineItem {
  srNo: number;
  productId: string;
  description: string;
  quantity: number;
  rate: number;
  valueExcludingTax: number;
  salesTax: number;
  valueIncludingTax: number;
  gstPercent: number;
}

/**
 * Company snapshot type
 * Stores historical company data at the time of invoice creation
 */
export interface CompanySnapshot {
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
}

/**
 * Invoice type for client-side use
 * Represents a complete invoice with all its properties
 */
export interface Invoice {
  _id: string;
  invoiceNumber: number;
  invoiceDate: string;
  company: string;
  companySnapshot: CompanySnapshot;
  lineItems: LineItem[];
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
  grandTotalInWords: string;
  generatedFilePath?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Line item input type for invoice creation
 * Minimal data needed to create a line item
 */
export interface LineItemInput {
  productId: string;
  quantity: number;
}

/**
 * Invoice creation input type
 * Used when creating a new invoice
 */
export interface CreateInvoiceInput {
  invoiceDate: string;
  companyId: string;
  lineItems: LineItemInput[];
}

/**
 * Line item database document type
 */
export interface LineItemDocument {
  srNo: number;
  productId: Types.ObjectId;
  description: string;
  quantity: number;
  rate: number;
  valueExcludingTax: number;
  salesTax: number;
  valueIncludingTax: number;
  gstPercent: number;
}

/**
 * Invoice database document type
 * Used internally with MongoDB ObjectId
 */
export interface InvoiceDocument {
  _id: Types.ObjectId;
  invoiceNumber: number;
  invoiceDate: Date;
  company: Types.ObjectId;
  companySnapshot: CompanySnapshot;
  lineItems: LineItemDocument[];
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
  grandTotalInWords: string;
  generatedFilePath?: string;
  createdAt: Date;
  updatedAt: Date;
}

import Invoice, { IInvoice } from '../models/invoice';
import { Types } from 'mongoose';

/**
 * Invoice repository for database operations with pagination and filtering
 */

export interface InvoiceFilters {
  companyId?: string | Types.ObjectId;
  startDate?: Date;
  endDate?: Date;
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Find all invoices with pagination and filtering
 * Results are sorted by invoice date (newest first) and invoice number (descending)
 * 
 * @param filters - Optional filters for company ID and date range
 * @param pagination - Optional pagination parameters (page and limit)
 * @returns Promise resolving to paginated result with invoices, total count, and pagination info
 */
export async function findAllInvoices(
  filters: InvoiceFilters = {},
  pagination: PaginationOptions = {}
): Promise<PaginatedResult<IInvoice>> {
  const { page = 1, limit = 10 } = pagination;
  const skip = (page - 1) * limit;
  
  // Build query filter
  const query: any = {};
  
  if (filters.companyId) {
    if (Types.ObjectId.isValid(filters.companyId)) {
      query.company = new Types.ObjectId(filters.companyId);
    }
  }
  
  if (filters.startDate || filters.endDate) {
    query.invoiceDate = {};
    if (filters.startDate) {
      query.invoiceDate.$gte = filters.startDate;
    }
    if (filters.endDate) {
      query.invoiceDate.$lte = filters.endDate;
    }
  }
  
  // Execute query with pagination
  const [data, total] = await Promise.all([
    Invoice.find(query)
      .sort({ invoiceDate: -1, invoiceNumber: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    Invoice.countDocuments(query).exec()
  ]);
  
  return {
    data,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit)
  };
}

/**
 * Find invoice by ID
 */
export async function findInvoiceById(id: string | Types.ObjectId): Promise<IInvoice | null> {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }
  return await Invoice.findById(id).lean().exec();
}

/**
 * Find invoice by invoice number
 */
export async function findInvoiceByNumber(invoiceNumber: number): Promise<IInvoice | null> {
  return await Invoice.findOne({ invoiceNumber }).lean().exec();
}

/**
 * Create a new invoice with all required data
 * 
 * @param data - Complete invoice data including number, date, company, line items, and totals
 * @returns Promise resolving to the created invoice
 * @throws Error if validation fails or duplicate invoice number exists
 */
export async function createInvoice(data: {
  invoiceNumber: number;
  invoiceDate: Date;
  company: Types.ObjectId;
  companySnapshot: {
    name: string;
    address: string;
    salesTaxRegistrationNo: string;
    ntn: string;
  };
  lineItems: Array<{
    srNo: number;
    productId: Types.ObjectId;
    description: string;
    quantity: number;
    rate: number;
    valueExcludingTax: number;
    salesTax: number;
    valueIncludingTax: number;
    gstPercent: number;
  }>;
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
  grandTotalInWords: string;
  generatedFilePath?: string;
}): Promise<IInvoice> {
  const invoice = new Invoice(data);
  return await invoice.save();
}

/**
 * Update invoice by ID
 */
export async function updateInvoice(
  id: string | Types.ObjectId,
  data: Partial<{
    generatedFilePath: string;
  }>
): Promise<IInvoice | null> {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }
  return await Invoice.findByIdAndUpdate(
    id,
    { $set: data },
    { new: true, runValidators: true }
  ).lean().exec();
}

/**
 * Delete invoice by ID
 */
export async function deleteInvoice(id: string | Types.ObjectId): Promise<boolean> {
  if (!Types.ObjectId.isValid(id)) {
    return false;
  }
  const result = await Invoice.findByIdAndDelete(id).exec();
  return result !== null;
}

/**
 * Find recent invoices sorted by creation date
 * 
 * @param limit - Maximum number of invoices to return (default: 10)
 * @returns Promise resolving to array of recent invoices
 */
export async function findRecentInvoices(limit: number = 10): Promise<IInvoice[]> {
  return await Invoice.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean()
    .exec();
}

/**
 * Count total invoices matching the given filters
 * 
 * @param filters - Optional filters for company ID and date range
 * @returns Promise resolving to the count of matching invoices
 */
export async function countInvoices(filters: InvoiceFilters = {}): Promise<number> {
  const query: any = {};
  
  if (filters.companyId) {
    if (Types.ObjectId.isValid(filters.companyId)) {
      query.company = new Types.ObjectId(filters.companyId);
    }
  }
  
  if (filters.startDate || filters.endDate) {
    query.invoiceDate = {};
    if (filters.startDate) {
      query.invoiceDate.$gte = filters.startDate;
    }
    if (filters.endDate) {
      query.invoiceDate.$lte = filters.endDate;
    }
  }
  
  return await Invoice.countDocuments(query).exec();
}

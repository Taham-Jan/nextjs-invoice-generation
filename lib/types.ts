import type { Role } from "@/lib/config/permissions";

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CustomerDto {
  _id: string;
  name: string;
  address: string;
  salesTaxRegistrationNo: string;
  ntn: string;
  email?: string;
  phone?: string;
  isActive: boolean;
  customFields?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDto {
  _id: string;
  name: string;
  description?: string;
  rate: number;
  gstPercent: number;
  isActive: boolean;
  customFields?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItemDto {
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

export interface InvoiceDto {
  _id: string;
  invoiceNumber: number;
  formattedNumber: string;
  invoiceDate: string;
  dueDate?: string | null;
  customer: string;
  customerSnapshot: {
    name: string;
    address: string;
    salesTaxRegistrationNo: string;
    ntn: string;
    email?: string;
    phone?: string;
  };
  lineItems: InvoiceLineItemDto[];
  subtotal: number;
  totalSalesTax: number;
  grandTotal: number;
  grandTotalInWords: string;
  status: "issued" | "void";
  reference?: string;
  notes?: string;
  terms?: string;
  customFields: Record<string, unknown>;
  publicToken?: string | null;
  voidedAt?: string | null;
  voidReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TenantDto {
  _id: string;
  name: string;
  slug: string;
  status: "active" | "suspended" | "archived";
  suspendedReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserDto {
  _id: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string | null;
  status: "active" | "suspended";
  mustChangePassword: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogDto {
  _id: string;
  tenantId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}

export interface TenantStatsDto {
  invoiceCount: number;
  issuedCount: number;
  voidCount: number;
  revenue: number;
  revenueThisMonth: number;
  invoiceCountThisMonth: number;
  customerCount: number;
  productCount: number;
  monthly: Array<{ month: string; total: number; count: number }>;
}

export interface PlatformStatsDto {
  tenants: { total: number; active: number; suspended: number };
  users: { total: number };
  invoices: { issued: number };
  customers: { active: number };
  revenue: { total: number; thisMonth: number; invoicesThisMonth: number };
}

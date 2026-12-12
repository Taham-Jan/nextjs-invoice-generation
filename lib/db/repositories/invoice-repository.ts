import Invoice, { type IInvoice } from "@/lib/db/models/invoice";
import Customer from "@/lib/db/models/customer";
import Product from "@/lib/db/models/product";
import { roundToDecimals } from "@/lib/utils/currency";
import { Types } from "mongoose";

export interface InvoiceFilters {
  customerId?: string;
  status?: "issued" | "void";
  startDate?: Date;
  endDate?: Date;
  search?: string;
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

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function findAllInvoices(
  tenantId: string,
  filters: InvoiceFilters = {},
  pagination: PaginationOptions = {}
): Promise<PaginatedResult<IInvoice>> {
  const page = Math.max(1, pagination.page ?? 1);
  const limit = Math.min(100, Math.max(1, pagination.limit ?? 10));
  const query: Record<string, unknown> = { tenantId };

  if (filters.customerId && Types.ObjectId.isValid(filters.customerId)) {
    query.customer = new Types.ObjectId(filters.customerId);
  }
  if (filters.status) query.status = filters.status;
  if (filters.startDate || filters.endDate) {
    const range: Record<string, Date> = {};
    if (filters.startDate) range.$gte = filters.startDate;
    if (filters.endDate) range.$lte = filters.endDate;
    query.invoiceDate = range;
  }
  if (filters.search) {
    const regex = escapeRegex(filters.search);
    query.$or = [
      { formattedNumber: { $regex: regex, $options: "i" } },
      { "customerSnapshot.name": { $regex: regex, $options: "i" } },
    ];
  }

  const [data, total] = await Promise.all([
    Invoice.find(query)
      .sort({ invoiceDate: -1, invoiceNumber: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Invoice.countDocuments(query),
  ]);

  return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function findInvoiceById(
  tenantId: string,
  id: string
): Promise<IInvoice | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  return Invoice.findOne({ _id: id, tenantId }).lean();
}

export async function findInvoiceByPublicToken(token: string): Promise<IInvoice | null> {
  return Invoice.findOne({ publicToken: token }).lean();
}

export async function findRecentInvoices(
  tenantId: string,
  limit = 8
): Promise<IInvoice[]> {
  return Invoice.find({ tenantId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

export interface TenantStats {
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

export async function getTenantStats(tenantId: string): Promise<TenantStats> {
  const tenantObjectId = new Types.ObjectId(tenantId);
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setUTCMonth(sixMonthsAgo.getUTCMonth() - 5);
  sixMonthsAgo.setUTCDate(1);
  sixMonthsAgo.setUTCHours(0, 0, 0, 0);

  const [invoiceCount, issuedAgg, voidCount, customerCount, productCount, monthlyAgg] =
    await Promise.all([
      Invoice.countDocuments({ tenantId: tenantObjectId }),
      Invoice.aggregate<{
        _id: null;
        revenue: number;
        issued: number;
        monthRevenue: number;
        monthCount: number;
      }>([
        { $match: { tenantId: tenantObjectId, status: "issued" } },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$grandTotal" },
            issued: { $sum: 1 },
            monthRevenue: {
              $sum: {
                $cond: [{ $gte: ["$invoiceDate", startOfMonth] }, "$grandTotal", 0],
              },
            },
            monthCount: {
              $sum: { $cond: [{ $gte: ["$invoiceDate", startOfMonth] }, 1, 0] },
            },
          },
        },
      ]),
      Invoice.countDocuments({ tenantId: tenantObjectId, status: "void" }),
      Customer.countDocuments({ tenantId: tenantObjectId, isActive: true }),
      Product.countDocuments({ tenantId: tenantObjectId, isActive: true }),
      Invoice.aggregate<{ _id: { year: number; month: number }; total: number; count: number }>([
        {
          $match: {
            tenantId: tenantObjectId,
            status: "issued",
            invoiceDate: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: { year: { $year: "$invoiceDate" }, month: { $month: "$invoiceDate" } },
            total: { $sum: "$grandTotal" },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),
    ]);

  const issued = issuedAgg[0];

  return {
    invoiceCount,
    issuedCount: issued?.issued ?? 0,
    voidCount,
    revenue: roundToDecimals(issued?.revenue ?? 0),
    revenueThisMonth: roundToDecimals(issued?.monthRevenue ?? 0),
    invoiceCountThisMonth: issued?.monthCount ?? 0,
    customerCount,
    productCount,
    monthly: monthlyAgg.map((row) => ({
      month: `${row._id.year}-${String(row._id.month).padStart(2, "0")}`,
      total: roundToDecimals(row.total),
      count: row.count,
    })),
  };
}

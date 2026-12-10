import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import Tenant from "@/lib/db/models/tenant";
import User from "@/lib/db/models/user";
import Invoice from "@/lib/db/models/invoice";
import Customer from "@/lib/db/models/customer";

export const GET = createApiHandler({
  permission: "platform:read",
  rateLimit: "read",
  handler: async () => {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [
      tenantTotal,
      tenantActive,
      tenantSuspended,
      userTotal,
      invoiceTotal,
      customerTotal,
      revenueAgg,
      monthRevenueAgg,
    ] = await Promise.all([
      Tenant.countDocuments({}),
      Tenant.countDocuments({ status: "active" }),
      Tenant.countDocuments({ status: "suspended" }),
      User.countDocuments({}),
      Invoice.countDocuments({ status: "issued" }),
      Customer.countDocuments({ isActive: true }),
      Invoice.aggregate<{ total: number }>([
        { $match: { status: "issued" } },
        { $group: { _id: null, total: { $sum: "$grandTotal" } } },
      ]),
      Invoice.aggregate<{ total: number; count: number }>([
        { $match: { status: "issued", invoiceDate: { $gte: startOfMonth } } },
        { $group: { _id: null, total: { $sum: "$grandTotal" }, count: { $sum: 1 } } },
      ]),
    ]);

    return successResponse({
      tenants: { total: tenantTotal, active: tenantActive, suspended: tenantSuspended },
      users: { total: userTotal },
      invoices: { issued: invoiceTotal },
      customers: { active: customerTotal },
      revenue: {
        total: revenueAgg[0]?.total ?? 0,
        thisMonth: monthRevenueAgg[0]?.total ?? 0,
        invoicesThisMonth: monthRevenueAgg[0]?.count ?? 0,
      },
    });
  },
});

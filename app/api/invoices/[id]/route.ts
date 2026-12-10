import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { findInvoiceById } from "@/lib/db/repositories/invoice-repository";
import { requireTenantId } from "@/lib/auth/context";
import { NotFoundError } from "@/lib/errors/api-errors";

export const GET = createApiHandler({
  permission: "invoice:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ principal, params }) => {
    const tenantId = requireTenantId(principal);
    const invoice = await findInvoiceById(tenantId, params.id);
    if (!invoice) throw new NotFoundError("Invoice", params.id);
    return successResponse({ invoice });
  },
});

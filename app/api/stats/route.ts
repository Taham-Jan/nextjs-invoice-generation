import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { requireTenantId } from "@/lib/auth/context";
import { getTenantStats } from "@/lib/db/repositories/invoice-repository";

export const GET = createApiHandler({
  permission: "invoice:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ principal }) => {
    const tenantId = requireTenantId(principal);
    const stats = await getTenantStats(tenantId);
    return successResponse({ stats });
  },
});

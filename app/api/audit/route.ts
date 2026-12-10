import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { requireTenantId } from "@/lib/auth/context";
import { listAuditLogs } from "@/lib/services/audit-service";

export const GET = createApiHandler({
  permission: "audit:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ request, principal }) => {
    const tenantId = requireTenantId(principal);
    const params = request.nextUrl.searchParams;
    const result = await listAuditLogs({
      tenantId,
      page: Number.parseInt(params.get("page") ?? "1", 10) || 1,
      limit: Number.parseInt(params.get("limit") ?? "25", 10) || 25,
      action: params.get("action") ?? undefined,
    });
    return successResponse(result);
  },
});

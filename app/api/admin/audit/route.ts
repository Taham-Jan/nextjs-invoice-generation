import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { listAuditLogs } from "@/lib/services/audit-service";
import { Types } from "mongoose";

export const GET = createApiHandler({
  permission: "platform:read",
  rateLimit: "read",
  handler: async ({ request }) => {
    const params = request.nextUrl.searchParams;
    const tenantId = params.get("tenantId");
    const result = await listAuditLogs({
      tenantId: tenantId && Types.ObjectId.isValid(tenantId) ? tenantId : undefined,
      page: Number.parseInt(params.get("page") ?? "1", 10) || 1,
      limit: Number.parseInt(params.get("limit") ?? "25", 10) || 25,
      action: params.get("action") ?? undefined,
    });
    return successResponse(result);
  },
});

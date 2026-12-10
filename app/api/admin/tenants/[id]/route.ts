import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { getTenant, updateTenant } from "@/lib/services/tenant-service";
import { updateTenantSchema } from "@/lib/validations/entities-schema";
import { NotFoundError } from "@/lib/errors/api-errors";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "tenant:read",
  rateLimit: "read",
  handler: async ({ params }) => {
    const tenant = await getTenant(params.id);
    if (!tenant) throw new NotFoundError("Tenant", params.id);
    return successResponse({ tenant });
  },
});

export const PATCH = createApiHandler({
  permission: "tenant:update",
  rateLimit: "mutation",
  handler: async ({ request, principal, params, requestId }) => {
    const body = await validateBody(request, updateTenantSchema);
    const tenant = await updateTenant(params.id, body);

    const action =
      body.status === "suspended"
        ? "tenant.suspended"
        : body.status === "active"
          ? "tenant.reactivated"
          : "tenant.updated";

    await writeAudit({
      tenantId: params.id,
      actor: principal,
      action,
      targetType: "Tenant",
      targetId: params.id,
      metadata: { status: tenant.status, reason: body.suspendedReason },
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse({ tenant });
  },
});

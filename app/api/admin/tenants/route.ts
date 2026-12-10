import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { createTenant, listTenants } from "@/lib/services/tenant-service";
import { createTenantSchema } from "@/lib/validations/entities-schema";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";
import type { TenantStatus } from "@/lib/db/models/tenant";

export const GET = createApiHandler({
  permission: "tenant:read",
  rateLimit: "read",
  handler: async ({ request }) => {
    const params = request.nextUrl.searchParams;
    const status = params.get("status");
    const result = await listTenants({
      page: Number.parseInt(params.get("page") ?? "1", 10) || 1,
      limit: Number.parseInt(params.get("limit") ?? "20", 10) || 20,
      status:
        status === "active" || status === "suspended" || status === "archived"
          ? (status as TenantStatus)
          : undefined,
      search: params.get("search") ?? undefined,
    });
    return successResponse({
      tenants: result.data,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    });
  },
});

export const POST = createApiHandler({
  permission: "tenant:create",
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const body = await validateBody(request, createTenantSchema);
    const result = await createTenant({
      name: body.name,
      slug: body.slug,
      adminEmail: body.adminEmail,
      adminName: body.adminName,
      adminPassword: body.adminPassword,
      createdBy: principal.userId,
    });

    await writeAudit({
      tenantId: String(result.tenant._id),
      actor: principal,
      action: "tenant.created",
      targetType: "Tenant",
      targetId: String(result.tenant._id),
      metadata: { name: result.tenant.name, slug: result.tenant.slug },
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse(result, 201);
  },
});

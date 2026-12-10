import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { findAllProducts, createProduct } from "@/lib/db/repositories/product-repository";
import { createProductSchema } from "@/lib/validations/entities-schema";
import { requireTenantId } from "@/lib/auth/context";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "product:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ request, principal }) => {
    const tenantId = requireTenantId(principal);
    const params = request.nextUrl.searchParams;
    const result = await findAllProducts(tenantId, {
      activeOnly: params.get("active") === "true",
      search: params.get("search") ?? undefined,
      page: Number.parseInt(params.get("page") ?? "1", 10) || 1,
      limit: Number.parseInt(params.get("limit") ?? "50", 10) || 50,
    });
    return successResponse({
      products: result.data,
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
  permission: "product:write",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, createProductSchema);
    const product = await createProduct(tenantId, {
      ...body,
      gstPercent: body.gstPercent ?? 0,
    });

    await writeAudit({
      tenantId,
      actor: principal,
      action: "product.created",
      targetType: "Product",
      targetId: String(product._id),
      metadata: { name: product.name },
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse({ product }, 201);
  },
});

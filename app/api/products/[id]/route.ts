import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import {
  findProductById,
  updateProduct,
  deactivateProduct,
} from "@/lib/db/repositories/product-repository";
import { updateProductSchema } from "@/lib/validations/entities-schema";
import { requireTenantId } from "@/lib/auth/context";
import { NotFoundError } from "@/lib/errors/api-errors";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "product:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ principal, params }) => {
    const tenantId = requireTenantId(principal);
    const product = await findProductById(tenantId, params.id);
    if (!product) throw new NotFoundError("Product", params.id);
    return successResponse({ product });
  },
});

export const PATCH = createApiHandler({
  permission: "product:write",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, params, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, updateProductSchema);
    const product = await updateProduct(tenantId, params.id, body);
    if (!product) throw new NotFoundError("Product", params.id);

    await writeAudit({
      tenantId,
      actor: principal,
      action: "product.updated",
      targetType: "Product",
      targetId: params.id,
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ product });
  },
});

export const DELETE = createApiHandler({
  permission: "product:delete",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, params, requestId }) => {
    const tenantId = requireTenantId(principal);
    const product = await deactivateProduct(tenantId, params.id);
    if (!product) throw new NotFoundError("Product", params.id);

    await writeAudit({
      tenantId,
      actor: principal,
      action: "product.deactivated",
      targetType: "Product",
      targetId: params.id,
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ product });
  },
});

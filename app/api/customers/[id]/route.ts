import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import {
  findCustomerById,
  updateCustomer,
  deactivateCustomer,
} from "@/lib/db/repositories/customer-repository";
import { updateCustomerSchema } from "@/lib/validations/entities-schema";
import { requireTenantId } from "@/lib/auth/context";
import { NotFoundError } from "@/lib/errors/api-errors";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "customer:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ principal, params }) => {
    const tenantId = requireTenantId(principal);
    const customer = await findCustomerById(tenantId, params.id);
    if (!customer) throw new NotFoundError("Customer", params.id);
    return successResponse({ customer });
  },
});

export const PATCH = createApiHandler({
  permission: "customer:write",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, params, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, updateCustomerSchema);
    const customer = await updateCustomer(tenantId, params.id, body);
    if (!customer) throw new NotFoundError("Customer", params.id);

    await writeAudit({
      tenantId,
      actor: principal,
      action: "customer.updated",
      targetType: "Customer",
      targetId: params.id,
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ customer });
  },
});

export const DELETE = createApiHandler({
  permission: "customer:delete",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, params, requestId }) => {
    const tenantId = requireTenantId(principal);
    const customer = await deactivateCustomer(tenantId, params.id);
    if (!customer) throw new NotFoundError("Customer", params.id);

    await writeAudit({
      tenantId,
      actor: principal,
      action: "customer.deactivated",
      targetType: "Customer",
      targetId: params.id,
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ customer });
  },
});

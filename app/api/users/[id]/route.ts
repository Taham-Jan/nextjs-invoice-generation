import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { updateUserForActor, deleteUserForActor, findUserById } from "@/lib/services/user-service";
import { updateUserSchema } from "@/lib/validations/auth-schema";
import { NotFoundError } from "@/lib/errors/api-errors";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "user:read",
  rateLimit: "read",
  handler: async ({ principal, params }) => {
    const user = await findUserById(params.id);
    if (!user) throw new NotFoundError("User", params.id);
    if (principal.role === "company_admin" && String(user.tenantId) !== principal.tenantId) {
      throw new NotFoundError("User", params.id);
    }
    return successResponse({ user });
  },
});

export const PATCH = createApiHandler({
  permission: "user:update",
  rateLimit: "mutation",
  handler: async ({ request, principal, params, requestId }) => {
    const body = await validateBody(request, updateUserSchema);
    const user = await updateUserForActor(principal, params.id, body);

    await writeAudit({
      tenantId: principal.tenantId,
      actor: principal,
      action: "user.updated",
      targetType: "User",
      targetId: params.id,
      metadata: { role: body.role, status: body.status },
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse({ user });
  },
});

export const DELETE = createApiHandler({
  permission: "user:delete",
  rateLimit: "mutation",
  handler: async ({ request, principal, params, requestId }) => {
    await deleteUserForActor(principal, params.id);

    await writeAudit({
      tenantId: principal.tenantId,
      actor: principal,
      action: "user.deleted",
      targetType: "User",
      targetId: params.id,
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse({ deleted: true });
  },
});

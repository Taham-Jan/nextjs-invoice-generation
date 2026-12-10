import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { createUserForActor, listUsersForActor } from "@/lib/services/user-service";
import { createUserSchema } from "@/lib/validations/auth-schema";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "user:read",
  rateLimit: "read",
  handler: async ({ request, principal }) => {
    const params = request.nextUrl.searchParams;
    const tenantId = params.get("tenantId");
    const result = await listUsersForActor(principal, {
      page: Number.parseInt(params.get("page") ?? "1", 10) || 1,
      limit: Number.parseInt(params.get("limit") ?? "25", 10) || 25,
      search: params.get("search") ?? undefined,
      tenantId: tenantId === "null" ? null : tenantId ?? undefined,
    });
    return successResponse({
      users: result.data,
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
  permission: "user:create",
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const body = await validateBody(request, createUserSchema);
    const result = await createUserForActor(principal, {
      email: body.email,
      name: body.name,
      role: body.role,
      tenantId: body.tenantId ?? null,
      password: body.password,
      status: body.status,
      mustChangePassword: body.mustChangePassword,
    });

    await writeAudit({
      tenantId: principal.tenantId,
      actor: principal,
      action: "user.created",
      targetType: "User",
      targetId: String(result.user._id),
      metadata: { role: result.user.role, email: result.user.email },
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse(result, 201);
  },
});

import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { onboardTenant } from "@/lib/services/tenant-service";
import { tenantOnboardingRequestSchema } from "@/lib/validations/entities-schema";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const POST = createApiHandler({
  permission: "tenant:create",
  rateLimit: "mutation",
  idempotent: true,
  handler: async ({ request, principal, requestId }) => {
    const body = await validateBody(request, tenantOnboardingRequestSchema);
    const result = await onboardTenant({ ...body, createdBy: principal.userId });

    await writeAudit({
      tenantId: String(result.tenant._id),
      actor: principal,
      action: "tenant.onboarded",
      targetType: "Tenant",
      targetId: String(result.tenant._id),
      metadata: {
        name: result.tenant.name,
        slug: result.tenant.slug,
        adminProvisioned: Boolean(result.admin),
      },
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse(result, 201);
  },
});

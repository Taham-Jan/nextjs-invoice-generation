import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import {
  getActiveInvoiceForm,
  saveInvoiceForm,
  listInvoiceFormVersions,
} from "@/lib/services/form-service";
import { createFormSchema } from "@/lib/validations/form-schema";
import { requireTenantId } from "@/lib/auth/context";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "form:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ principal }) => {
    const tenantId = requireTenantId(principal);
    const [form, versions] = await Promise.all([
      getActiveInvoiceForm(tenantId),
      listInvoiceFormVersions(tenantId),
    ]);
    return successResponse({ form, versions });
  },
});

export const PUT = createApiHandler({
  permission: "form:write",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, createFormSchema);
    const form = await saveInvoiceForm({
      tenantId,
      name: body.name,
      definition: body.definition,
      createdBy: principal.userId,
    });

    await writeAudit({
      tenantId,
      actor: principal,
      action: "form.tenant_updated",
      targetType: "FormDefinition",
      targetId: form.id ?? undefined,
      metadata: { version: form.version },
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ form });
  },
});

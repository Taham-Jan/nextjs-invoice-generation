import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import {
  getActiveInvoiceForm,
  saveInvoiceForm,
  listInvoiceFormVersions,
} from "@/lib/services/form-service";
import { createFormSchema } from "@/lib/validations/form-schema";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "platform:read",
  rateLimit: "read",
  handler: async () => {
    const [form, versions] = await Promise.all([
      getActiveInvoiceForm(null),
      listInvoiceFormVersions(null),
    ]);
    return successResponse({ form, versions });
  },
});

export const PUT = createApiHandler({
  permission: "platform:write",
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const body = await validateBody(request, createFormSchema);
    const form = await saveInvoiceForm({
      tenantId: null,
      name: body.name,
      definition: body.definition,
      createdBy: principal.userId,
    });

    await writeAudit({
      actor: principal,
      action: "form.platform_updated",
      targetType: "FormDefinition",
      targetId: form.id ?? undefined,
      metadata: { version: form.version },
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ form });
  },
});

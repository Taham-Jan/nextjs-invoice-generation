import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import {
  getActiveInvoiceTemplate,
  saveInvoiceTemplate,
  listTemplateVersions,
} from "@/lib/services/template-service";
import { saveTemplateSchema } from "@/lib/validations/template-schema";
import { requireTenantId } from "@/lib/auth/context";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "template:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ principal }) => {
    const tenantId = requireTenantId(principal);
    const [template, versions] = await Promise.all([
      getActiveInvoiceTemplate(tenantId),
      listTemplateVersions(tenantId),
    ]);
    return successResponse({ template, versions });
  },
});

export const PUT = createApiHandler({
  permission: "template:write",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, saveTemplateSchema);
    const template = await saveInvoiceTemplate({
      tenantId,
      name: body.name,
      html: body.html,
      css: body.css,
      theme: body.theme,
      createdBy: principal.userId,
    });

    await writeAudit({
      tenantId,
      actor: principal,
      action: "template.tenant_updated",
      targetType: "DocumentTemplate",
      targetId: template.id ?? undefined,
      metadata: { version: template.version },
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ template });
  },
});

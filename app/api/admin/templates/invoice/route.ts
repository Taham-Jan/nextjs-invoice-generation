import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import {
  getActiveInvoiceTemplate,
  saveInvoiceTemplate,
  listTemplateVersions,
} from "@/lib/services/template-service";
import { saveTemplateSchema } from "@/lib/validations/template-schema";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const GET = createApiHandler({
  permission: "platform:read",
  rateLimit: "read",
  handler: async () => {
    const [template, versions] = await Promise.all([
      getActiveInvoiceTemplate(null),
      listTemplateVersions(null),
    ]);
    return successResponse({ template, versions });
  },
});

export const PUT = createApiHandler({
  permission: "platform:write",
  rateLimit: "mutation",
  handler: async ({ request, principal, requestId }) => {
    const body = await validateBody(request, saveTemplateSchema);
    const template = await saveInvoiceTemplate({
      tenantId: null,
      name: body.name,
      html: body.html,
      css: body.css,
      theme: body.theme,
      createdBy: principal.userId,
    });

    await writeAudit({
      actor: principal,
      action: "template.platform_updated",
      targetType: "DocumentTemplate",
      targetId: template.id ?? undefined,
      metadata: { version: template.version },
      ip: clientIp(request),
      requestId,
    });

    return successResponse({ template });
  },
});

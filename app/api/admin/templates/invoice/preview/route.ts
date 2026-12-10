import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { getPlatformSettings } from "@/lib/services/settings-service";
import { renderTemplate, type ActiveTemplate } from "@/lib/services/template-service";
import { buildSampleInvoiceContext } from "@/lib/services/invoice-render-service";
import { sanitizeCss, sanitizeHtml } from "@/lib/security/sanitize";
import { previewTemplateSchema } from "@/lib/validations/template-schema";

export const POST = createApiHandler({
  permission: "platform:write",
  rateLimit: "templatePreview",
  handler: async ({ request }) => {
    const body = await validateBody(request, previewTemplateSchema);
    const settings = await getPlatformSettings();
    const context = buildSampleInvoiceContext(settings);

    const preview: ActiveTemplate = {
      id: null,
      version: 0,
      name: "Preview",
      html: body.html,
      css: body.css,
      theme: body.theme,
      isDefault: false,
    };

    const rendered = renderTemplate(preview.html, context);

    return successResponse({
      html: sanitizeHtml(rendered),
      css: sanitizeCss(preview.css),
      theme: preview.theme,
    });
  },
});

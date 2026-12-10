import { createApiHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { requireTenantId } from "@/lib/auth/context";
import { findInvoiceById } from "@/lib/db/repositories/invoice-repository";
import { NotFoundError } from "@/lib/errors/api-errors";
import { getTenantSettings } from "@/lib/services/settings-service";
import {
  getActiveInvoiceTemplate,
  renderDocument,
  type ActiveTemplate,
} from "@/lib/services/template-service";
import { buildInvoiceRenderContext } from "@/lib/services/invoice-render-service";
import type { PlatformSettings } from "@/lib/config/settings";

export const GET = createApiHandler({
  permission: "invoice:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ principal, params }) => {
    const tenantId = requireTenantId(principal);
    const invoice = await findInvoiceById(tenantId, params.id);
    if (!invoice) throw new NotFoundError("Invoice", params.id);

    const settings =
      (invoice.settingsSnapshot as PlatformSettings | null) ??
      (await getTenantSettings(tenantId));

    const template =
      (invoice.templateSnapshot as ActiveTemplate | null) ??
      (await getActiveInvoiceTemplate(tenantId));

    const document = renderDocument(template, buildInvoiceRenderContext(invoice, settings));
    return successResponse({ document });
  },
});

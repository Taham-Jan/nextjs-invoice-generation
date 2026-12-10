import { createPublicHandler } from "@/lib/api/guard";
import { successResponse } from "@/lib/api/route-handler";
import { NotFoundError } from "@/lib/errors/api-errors";
import { findInvoiceByPublicToken } from "@/lib/db/repositories/invoice-repository";
import Tenant from "@/lib/db/models/tenant";
import { getTenantSettings } from "@/lib/services/settings-service";
import {
  getActiveInvoiceTemplate,
  renderDocument,
  type ActiveTemplate,
} from "@/lib/services/template-service";
import { buildInvoiceRenderContext } from "@/lib/services/invoice-render-service";
import type { PlatformSettings } from "@/lib/config/settings";

export const GET = createPublicHandler({
  rateLimit: "publicInvoice",
  rateLimitKey: (request) => `public-invoice:${request.nextUrl.pathname}`,
  handler: async ({ request }) => {
    const token = request.nextUrl.pathname.split("/").pop() ?? "";
    if (!token || token.length < 16) throw new NotFoundError("Invoice");

    const invoice = await findInvoiceByPublicToken(token);
    if (!invoice || invoice.status !== "issued") throw new NotFoundError("Invoice");

    const tenant = await Tenant.findById(invoice.tenantId).select("status").lean();
    if (!tenant || tenant.status !== "active") throw new NotFoundError("Invoice");

    const settings =
      (invoice.settingsSnapshot as PlatformSettings | null) ??
      (await getTenantSettings(String(invoice.tenantId)));

    if (!settings.invoice.publicLinksEnabled) throw new NotFoundError("Invoice");

    const template =
      (invoice.templateSnapshot as ActiveTemplate | null) ??
      (await getActiveInvoiceTemplate(String(invoice.tenantId)));

    const document = renderDocument(template, buildInvoiceRenderContext(invoice, settings));

    return successResponse({
      invoice: {
        number: invoice.formattedNumber,
        date: invoice.invoiceDate,
        dueDate: invoice.dueDate,
        status: invoice.status,
        grandTotal: invoice.grandTotal,
      },
      document,
    });
  },
});

import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { voidInvoice } from "@/lib/services/invoice-service";
import { voidInvoiceSchema } from "@/lib/validations/entities-schema";
import { requireTenantId } from "@/lib/auth/context";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

export const POST = createApiHandler({
  permission: "invoice:void",
  tenantRequired: true,
  rateLimit: "mutation",
  handler: async ({ request, principal, params, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, voidInvoiceSchema);

    const invoice = await voidInvoice({
      tenantId,
      invoiceId: params.id,
      reason: body.reason,
    });

    await writeAudit({
      tenantId,
      actor: principal,
      action: "invoice.voided",
      targetType: "Invoice",
      targetId: params.id,
      metadata: { reason: body.reason, number: invoice.formattedNumber },
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse({ invoice });
  },
});

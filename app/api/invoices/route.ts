import { createApiHandler } from "@/lib/api/guard";
import { successResponse, validateBody } from "@/lib/api/route-handler";
import { findAllInvoices } from "@/lib/db/repositories/invoice-repository";
import { createInvoice } from "@/lib/services/invoice-service";
import { createInvoiceSchema } from "@/lib/validations/entities-schema";
import { requireTenantId } from "@/lib/auth/context";
import { endOfDayUtc, isValidDate, parseDateInput } from "@/lib/utils/date";
import { ValidationError } from "@/lib/errors/api-errors";
import { writeAudit } from "@/lib/services/audit-service";
import { clientIp } from "@/lib/redis/rate-limit";

function parseFilterDate(field: string, raw: string | null): Date | undefined {
  if (!raw) return undefined;
  const parsed = parseDateInput(raw);
  if (!isValidDate(parsed)) {
    throw new ValidationError(`Invalid ${field}`, [{ field, message: "Invalid date" }]);
  }
  return parsed;
}

export const GET = createApiHandler({
  permission: "invoice:read",
  tenantRequired: true,
  rateLimit: "read",
  handler: async ({ request, principal }) => {
    const tenantId = requireTenantId(principal);
    const params = request.nextUrl.searchParams;
    const status = params.get("status");

    const startDate = parseFilterDate("startDate", params.get("startDate"));
    const endDate = parseFilterDate("endDate", params.get("endDate"));

    if (startDate && endDate && startDate.getTime() > endDate.getTime()) {
      throw new ValidationError("The start date must be on or before the end date", [
        { field: "startDate", message: "Start date is after end date" },
      ]);
    }

    const result = await findAllInvoices(
      tenantId,
      {
        customerId: params.get("customerId") ?? undefined,
        status: status === "issued" || status === "void" ? status : undefined,
        startDate,
        endDate: endDate ? endOfDayUtc(endDate) : undefined,
        search: params.get("search") ?? undefined,
      },
      {
        page: Number.parseInt(params.get("page") ?? "1", 10) || 1,
        limit: Number.parseInt(params.get("limit") ?? "10", 10) || 10,
      }
    );

    return successResponse({
      invoices: result.data,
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
  permission: "invoice:create",
  tenantRequired: true,
  rateLimit: "mutation",
  idempotent: true,
  handler: async ({ request, principal, requestId }) => {
    const tenantId = requireTenantId(principal);
    const body = await validateBody(request, createInvoiceSchema);

    const invoiceDate = parseDateInput(body.invoiceDate);
    if (Number.isNaN(invoiceDate.getTime())) {
      throw new ValidationError("Invalid invoice date", [
        { field: "invoiceDate", message: "Invalid date" },
      ]);
    }

    let dueDate: Date | null = null;
    if (body.dueDate) {
      dueDate = parseDateInput(body.dueDate);
      if (Number.isNaN(dueDate.getTime())) {
        throw new ValidationError("Invalid due date", [
          { field: "dueDate", message: "Invalid date" },
        ]);
      }
      if (dueDate.getTime() < invoiceDate.getTime()) {
        throw new ValidationError("The due date cannot be before the invoice date", [
          { field: "dueDate", message: "Due date is before the invoice date" },
        ]);
      }
    }

    const invoice = await createInvoice({
      tenantId,
      userId: principal.userId,
      invoiceDate,
      dueDate,
      customerId: body.customerId,
      lineItems: body.lineItems,
      reference: body.reference,
      notes: body.notes,
      terms: body.terms,
      customFields: body.customFields,
      requestId,
    });

    await writeAudit({
      tenantId,
      actor: principal,
      action: "invoice.created",
      targetType: "Invoice",
      targetId: String(invoice._id),
      metadata: { number: invoice.formattedNumber, total: invoice.grandTotal },
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      requestId,
    });

    return successResponse({ invoice }, 201);
  },
});

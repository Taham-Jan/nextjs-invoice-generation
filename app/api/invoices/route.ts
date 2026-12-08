import { NextRequest, NextResponse } from "next/server";
import { findAllInvoices } from "@/lib/db/repositories/invoice-repository";
import { createInvoice } from "@/lib/services/invoice-service";
import { createInvoiceSchema } from "@/lib/validations/invoice-schema";
import connectDB from "@/lib/db/connection";
import { handleError, validateBody, successResponse } from "@/lib/api/route-handler";
import { parseDate } from "@/lib/utils/date";
import { ValidationError } from "@/lib/errors/api-errors";

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const searchParams = request.nextUrl.searchParams;

    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);

    const companyId = searchParams.get("companyId") || undefined;
    const startDate = searchParams.get("startDate")
      ? new Date(searchParams.get("startDate")!)
      : undefined;
    const endDate = searchParams.get("endDate")
      ? new Date(searchParams.get("endDate")!)
      : undefined;

    const result = await findAllInvoices({ companyId, startDate, endDate }, { page, limit });

    return successResponse({
      invoices: result.data,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const validatedData: any = await validateBody(request, createInvoiceSchema);

    const invoiceDate = parseDate(validatedData.invoiceDate);

    if (isNaN(invoiceDate.getTime())) {
      throw new ValidationError("Invalid date format");
    }

    const invoice = await createInvoice({
      invoiceDate,
      companyId: validatedData.companyId,
      lineItems: validatedData.lineItems,
    });

    return successResponse({ invoice }, 201);
  } catch (error) {
    return handleError(error);
  }
}

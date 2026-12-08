import { NextRequest, NextResponse } from "next/server";
import { findInvoiceById } from "@/lib/db/repositories/invoice-repository";
import connectDB from "@/lib/db/connection";
import { handleError, successResponse } from "@/lib/api/route-handler";
import { NotFoundError } from "@/lib/errors/api-errors";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const invoice = await findInvoiceById(id);

    if (!invoice) {
      throw new NotFoundError("Invoice", id);
    }

    return successResponse({ invoice });
  } catch (error) {
    return handleError(error);
  }
}

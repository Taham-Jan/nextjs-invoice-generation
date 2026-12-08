import { NextRequest, NextResponse } from "next/server";
import {
  findCompanyById,
  updateCompany,
  deleteCompany,
} from "@/lib/db/repositories/company-repository";
import { updateCompanySchema } from "@/lib/validations/company-schema";
import connectDB from "@/lib/db/connection";
import { handleError, validateBody, successResponse } from "@/lib/api/route-handler";
import { NotFoundError } from "@/lib/errors/api-errors";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const company = await findCompanyById(id);

    if (!company) {
      throw new NotFoundError("Company", id);
    }

    return successResponse({ company });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const validatedData = await validateBody(request, updateCompanySchema);
    const company = await updateCompany(id, validatedData);

    if (!company) {
      throw new NotFoundError("Company", id);
    }

    return successResponse({ company });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await params;
    const company = await deleteCompany(id);

    if (!company) {
      throw new NotFoundError("Company", id);
    }

    return successResponse({ success: true, message: "Company deleted successfully" });
  } catch (error) {
    return handleError(error);
  }
}

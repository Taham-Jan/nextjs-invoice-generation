import { NextRequest, NextResponse } from "next/server";
import { findAllCompanies, createCompany } from "@/lib/db/repositories/company-repository";
import { createCompanySchema } from "@/lib/validations/company-schema";
import connectDB from "@/lib/db/connection";
import { handleError, validateBody, successResponse } from "@/lib/api/route-handler";

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const searchParams = request.nextUrl.searchParams;
    const activeOnly = searchParams.get("active") === "true";

    const companies = await findAllCompanies(activeOnly);

    return successResponse({ companies });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const validatedData = await validateBody(request, createCompanySchema);
    const company = await createCompany(validatedData);

    return successResponse({ company }, 201);
  } catch (error) {
    return handleError(error);
  }
}

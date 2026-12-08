import { NextRequest, NextResponse } from "next/server";
import { findAllProducts, createProduct } from "@/lib/db/repositories/product-repository";
import { createProductSchema } from "@/lib/validations/product-schema";
import connectDB from "@/lib/db/connection";
import { handleError, validateBody, successResponse } from "@/lib/api/route-handler";

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const searchParams = request.nextUrl.searchParams;
    const activeOnly = searchParams.get("active") === "true";

    const products = await findAllProducts(activeOnly);

    return successResponse({ products });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const validatedData = await validateBody(request, createProductSchema);
    const product = await createProduct(validatedData);

    return successResponse({ product }, 201);
  } catch (error) {
    return handleError(error);
  }
}

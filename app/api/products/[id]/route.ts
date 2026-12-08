import { NextRequest, NextResponse } from "next/server";
import {
  findProductById,
  updateProduct,
  deleteProduct,
} from "@/lib/db/repositories/product-repository";
import { updateProductSchema } from "@/lib/validations/product-schema";
import connectDB from "@/lib/db/connection";
import { handleError, validateBody, successResponse } from "@/lib/api/route-handler";
import { NotFoundError } from "@/lib/errors/api-errors";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const product = await findProductById(id);

    if (!product) {
      throw new NotFoundError("Product", id);
    }

    return successResponse({ product });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const validatedData = await validateBody(request, updateProductSchema);
    const product = await updateProduct(id, validatedData);

    if (!product) {
      throw new NotFoundError("Product", id);
    }

    return successResponse({ product });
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
    const product = await deleteProduct(id);

    if (!product) {
      throw new NotFoundError("Product", id);
    }

    return successResponse({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    return handleError(error);
  }
}

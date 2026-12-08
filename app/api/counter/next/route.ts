import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getNextSequenceValue } from "@/lib/db/repositories/counter-repository";
import connectDB from "@/lib/db/connection";
import { handleError, validateBody, successResponse } from "@/lib/api/route-handler";

const counterRequestSchema = z.object({
  name: z.string().min(1, "Counter name is required"),
});

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const validatedData = await validateBody(request, counterRequestSchema);
    const nextValue = await getNextSequenceValue(validatedData.name);

    return successResponse({ nextValue });
  } catch (error) {
    return handleError(error);
  }
}

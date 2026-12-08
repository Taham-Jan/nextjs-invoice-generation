import { NextRequest, NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import connectDB from "@/lib/db/connection";
import { ApiError, ErrorCodes } from "@/lib/errors/api-errors";

export type RouteHandler = (request: NextRequest, context?: any) => Promise<NextResponse>;

export const withErrorHandling = (handler: RouteHandler): RouteHandler => {
  return async (request: NextRequest, context?: any) => {
    try {
      await connectDB();
      return await handler(request, context);
    } catch (error) {
      return handleError(error);
    }
  };
};

export const handleError = (error: unknown): NextResponse => {
  console.error("API Error:", error);

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: ErrorCodes.VALIDATION_ERROR,
          message: "Validation failed",
          details: error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
      { status: 400 }
    );
  }

  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      },
      { status: error.statusCode }
    );
  }

  if (error instanceof Error) {
    if ((error as any).code === 11000) {
      const field = Object.keys((error as any).keyPattern || {})[0] || "field";
      return NextResponse.json(
        {
          success: false,
          error: {
            code: ErrorCodes.CONFLICT,
            message: `A record with this ${field} already exists`,
            details: { field },
          },
        },
        { status: 409 }
      );
    }
  }

  return NextResponse.json(
    {
      success: false,
      error: {
        code: ErrorCodes.INTERNAL_ERROR,
        message: "An unexpected error occurred",
      },
    },
    { status: 500 }
  );
};

export const validateBody = async <T>(request: NextRequest, schema: ZodType<T>): Promise<T> => {
  const body = await request.json();
  return schema.parse(body);
};

export const successResponse = <T>(data: T, status: number = 200): NextResponse => {
  return NextResponse.json(
    {
      success: true,
      data,
    },
    { status }
  );
};

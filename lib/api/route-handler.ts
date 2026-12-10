import { type NextRequest, NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import connectDB from "@/lib/db/connection";
import { ApiError, ErrorCodes, RateLimitError, ValidationError } from "@/lib/errors/api-errors";
import { logger } from "@/lib/logger";
import type { RateLimitResult } from "@/lib/redis/rate-limit";
import { rateLimitHeaders } from "@/lib/redis/rate-limit";

export type RouteHandler = (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => Promise<NextResponse>;

interface ErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export const handleError = (error: unknown, requestId?: string): NextResponse => {
  const base = (code: string, message: string, details?: unknown): ErrorBody => ({
    success: false,
    error: { code, message, details, requestId },
  });

  if (error instanceof ZodError) {
    return NextResponse.json(
      base(
        ErrorCodes.VALIDATION_ERROR,
        "Validation failed",
        error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }))
      ),
      { status: 400 }
    );
  }

  if (error instanceof ApiError) {
    if (error.statusCode >= 500) {
      logger.error("API error", { requestId, code: error.code, message: error.message });
    }
    const response = NextResponse.json(
      base(error.code ?? ErrorCodes.INTERNAL_ERROR, error.message, error.details),
      { status: error.statusCode }
    );
    if (error instanceof RateLimitError) {
      response.headers.set("Retry-After", String(error.retryAfterSeconds));
    }
    return response;
  }

  const maybeMongo = error as { code?: number; keyPattern?: Record<string, unknown>; name?: string };

  if (maybeMongo?.code === 11000) {
    const field = Object.keys(maybeMongo.keyPattern || {})[0] || "field";
    return NextResponse.json(
      base(ErrorCodes.CONFLICT, `A record with this ${field} already exists`, { field }),
      { status: 409 }
    );
  }

  if (maybeMongo?.name === "ValidationError") {
    return NextResponse.json(
      base(ErrorCodes.VALIDATION_ERROR, "Validation failed"),
      { status: 400 }
    );
  }

  if (maybeMongo?.name === "CastError") {
    return NextResponse.json(base(ErrorCodes.VALIDATION_ERROR, "Invalid identifier"), {
      status: 400,
    });
  }

  logger.error("Unhandled API error", { requestId, error });
  return NextResponse.json(
    base(ErrorCodes.INTERNAL_ERROR, "An unexpected error occurred"),
    { status: 500 }
  );
};

export const withErrorHandling = (handler: RouteHandler): RouteHandler => {
  return async (request, context) => {
    try {
      await connectDB();
      return await handler(request, context);
    } catch (error) {
      return handleError(error);
    }
  };
};

export const validateBody = async <T>(request: NextRequest, schema: ZodType<T>): Promise<T> => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON");
  }
  return schema.parse(body);
};

export const successResponse = <T>(data: T, status = 200): NextResponse => {
  return NextResponse.json({ success: true, data }, { status });
};

export function applyRateLimitHeaders(
  response: NextResponse,
  result: RateLimitResult
): NextResponse {
  for (const [key, value] of Object.entries(rateLimitHeaders(result))) {
    response.headers.set(key, value);
  }
  return response;
}

export function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  return response;
}

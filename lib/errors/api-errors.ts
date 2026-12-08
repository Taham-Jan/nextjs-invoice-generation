export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
    public details?: any
  ) {
    super(message);
    this.name = "ApiError";
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export class ValidationError extends ApiError {
  constructor(message: string, details?: any) {
    super(400, message, "VALIDATION_ERROR", details);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends ApiError {
  constructor(resource: string, identifier?: string) {
    const message = identifier
      ? `${resource} with identifier '${identifier}' not found`
      : `${resource} not found`;
    super(404, message, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export class ConflictError extends ApiError {
  constructor(resource: string, field: string) {
    super(409, `${resource} with this ${field} already exists`, "CONFLICT");
    this.name = "ConflictError";
  }
}

export class BusinessLogicError extends ApiError {
  constructor(message: string) {
    super(400, message, "BUSINESS_LOGIC_ERROR");
    this.name = "BusinessLogicError";
  }
}

export class DatabaseError extends ApiError {
  constructor(message: string = "Database operation failed") {
    super(500, message, "DATABASE_ERROR");
    this.name = "DatabaseError";
  }
}

export const ErrorCodes = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  BUSINESS_LOGIC_ERROR: "BUSINESS_LOGIC_ERROR",
  DATABASE_ERROR: "DATABASE_ERROR",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

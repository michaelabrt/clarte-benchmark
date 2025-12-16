import { createApiError } from "../utils/response.js";
import type { ApiError } from "../types/common.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("ErrorHandler");

export type ErrorCode = "NOT_FOUND" | "VALIDATION_ERROR" | "UNAUTHORIZED" | "FORBIDDEN" | "CONFLICT" | "INTERNAL_ERROR" | "RATE_LIMITED";

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, string>;

  constructor(code: ErrorCode, message: string, statusCode = 500, details?: Record<string, string>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function notFound(resource: string, id: string): AppError {
  return new AppError("NOT_FOUND", `${resource} with ID '${id}' not found`, 404);
}

export function validationFailed(errors: string[]): AppError {
  return new AppError("VALIDATION_ERROR", "Validation failed", 400, { errors: errors.join("; ") });
}

export function unauthorized(message = "Unauthorized"): AppError {
  return new AppError("UNAUTHORIZED", message, 401);
}

export function forbidden(message = "Forbidden"): AppError {
  return new AppError("FORBIDDEN", message, 403);
}

export function conflict(message: string): AppError {
  return new AppError("CONFLICT", message, 409);
}

export function rateLimited(): AppError {
  return new AppError("RATE_LIMITED", "Too many requests", 429);
}

export function handleError(error: unknown): ApiError {
  if (error instanceof AppError) {
    logger.warn("Application error", { code: error.code, message: error.message });
    return createApiError(error.code, error.message, error.details);
  }

  if (error instanceof Error) {
    logger.error("Unexpected error", { message: error.message, stack: error.stack });
    return createApiError("INTERNAL_ERROR", "An unexpected error occurred");
  }

  logger.error("Unknown error", { error: String(error) });
  return createApiError("INTERNAL_ERROR", "An unexpected error occurred");
}
// updated: 2026-02-01T14:00:00

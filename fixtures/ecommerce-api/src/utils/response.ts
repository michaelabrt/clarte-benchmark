import type { ApiResponse, ApiError } from "../types/common.js";

export function successResponse<T>(data: T): ApiResponse<T> {
  return { success: true, data };
}

export function errorResponse<T>(error: string): ApiResponse<T> {
  return { success: false, data: undefined as unknown as T, error };
}

export function createApiError(code: string, message: string, details?: Record<string, string>): ApiError {
  return { code, message, details };
}

export function notFoundError(resource: string, id: string): ApiError {
  return createApiError("NOT_FOUND", `${resource} with ID '${id}' not found`);
}

export function validationError(errors: string[]): ApiError {
  return createApiError("VALIDATION_ERROR", "Validation failed", {
    errors: errors.join("; "),
  });
}

export function unauthorizedError(message = "Unauthorized"): ApiError {
  return createApiError("UNAUTHORIZED", message);
}

export function forbiddenError(message = "Forbidden"): ApiError {
  return createApiError("FORBIDDEN", message);
}

export function conflictError(message: string): ApiError {
  return createApiError("CONFLICT", message);
}
// updated: 2026-02-01T14:00:00

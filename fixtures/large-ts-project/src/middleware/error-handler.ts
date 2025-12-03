import {
  AppError,
  isOperationalError,
  toAppError,
  ValidationError,
  RateLimitError,
} from "../errors.js";

/**
 * Structured error response format.
 */
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    statusCode: number;
    fields?: Record<string, string[]>;
    retryAfterMs?: number;
  };
  requestId?: string;
  timestamp: string;
}

/**
 * Serialize an error into a structured API response.
 */
export function serializeError(
  error: unknown,
  requestId?: string,
): ErrorResponse {
  const appError = toAppError(error);

  const response: ErrorResponse = {
    error: {
      code: appError.code,
      message: appError.isOperational
        ? appError.message
        : "An unexpected error occurred",
      statusCode: appError.statusCode,
    },
    timestamp: new Date().toISOString(),
  };

  if (requestId) {
    response.requestId = requestId;
  }

  if (error instanceof ValidationError) {
    response.error.fields = error.fields;
  }

  if (error instanceof RateLimitError) {
    response.error.retryAfterMs = error.retryAfterMs;
  }

  return response;
}

/**
 * Log an error with appropriate severity.
 */
export function logError(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  const appError = toAppError(error);

  const logEntry = {
    level: isOperationalError(error) ? "warn" : "error",
    code: appError.code,
    message: appError.message,
    statusCode: appError.statusCode,
    stack: appError.stack,
    ...context,
    timestamp: new Date().toISOString(),
  };

  if (isOperationalError(error)) {
    // Operational errors are expected; log as warnings
    console.warn(JSON.stringify(logEntry));
  } else {
    // Programming errors are unexpected; log as errors
    console.error(JSON.stringify(logEntry));
  }
}

/**
 * Central error handler that serializes and logs the error.
 */
export function handleError(
  error: unknown,
  requestId?: string,
  context?: Record<string, unknown>,
): ErrorResponse {
  logError(error, { requestId, ...context });
  return serializeError(error, requestId);
}

/**
 * Determine the HTTP status code for an error.
 */
export function getStatusCode(error: unknown): number {
  if (error instanceof AppError) {
    return error.statusCode;
  }
  return 500;
}

/**
 * Extract a safe, user-facing error message.
 */
export function getSafeMessage(error: unknown): string {
  if (isOperationalError(error)) {
    return error.message;
  }
  return "An unexpected error occurred. Please try again later.";
}

/**
 * Generate a unique request ID for tracing.
 */
export function generateRequestId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  return `req_${timestamp}_${random}`;
}

/**
 * Format error details for development/debug logging.
 */
export function formatErrorDebug(error: unknown): string {
  if (error instanceof AppError) {
    const lines = [
      `[${error.code}] ${error.message}`,
      `  Status: ${error.statusCode}`,
      `  Operational: ${error.isOperational}`,
    ];

    if (error instanceof ValidationError && Object.keys(error.fields).length > 0) {
      lines.push(`  Fields:`);
      for (const [field, messages] of Object.entries(error.fields)) {
        lines.push(`    ${field}: ${messages.join(", ")}`);
      }
    }

    if (error.stack) {
      lines.push(`  Stack: ${error.stack.split("\n").slice(1, 4).join("\n    ")}`);
    }

    return lines.join("\n");
  }

  if (error instanceof Error) {
    return `[UNKNOWN] ${error.message}\n  Stack: ${error.stack ?? "(no stack)"}`;
  }

  return `[UNKNOWN] ${String(error)}`;
}

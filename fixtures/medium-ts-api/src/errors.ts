export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export class RateLimitError extends ApiRequestError {
  constructor(
    public readonly retryAfterMs: number,
  ) {
    super("Rate limit exceeded", 429, "RATE_LIMITED");
    this.name = "RateLimitError";
  }
}

export class AuthenticationError extends ApiRequestError {
  constructor(message = "Authentication required") {
    super(message, 401, "UNAUTHORIZED");
    this.name = "AuthenticationError";
  }
}

export class NotFoundError extends ApiRequestError {
  constructor(resource: string, id: string) {
    super(`${resource} with id '${id}' not found`, 404, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export class ValidationError extends ApiRequestError {
  constructor(
    message: string,
    public readonly fieldErrors: Record<string, string[]>,
  ) {
    super(message, 422, "VALIDATION_ERROR", { fieldErrors });
    this.name = "ValidationError";
  }
}

export function isApiError(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError;
}

export function isRetryable(error: unknown): boolean {
  if (!(error instanceof ApiRequestError)) return false;
  return error.status === 429 || error.status >= 500;
}

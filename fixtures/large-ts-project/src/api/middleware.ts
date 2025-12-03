/**
 * Middleware functions for the API layer.
 * These wrap route handlers to add cross-cutting concerns.
 */

import type { RequestContext, ResponseContext, RouteHandler } from "./router.js";
import { authenticate, type AuthContext } from "../middleware/auth.js";
import { RateLimiter } from "../middleware/rate-limit.js";
import {
  handleError,
  generateRequestId,
  getStatusCode,
} from "../middleware/error-handler.js";
import { toAppError } from "../errors.js";

/**
 * Wrap a handler with error handling.
 */
export function withErrorHandling(handler: RouteHandler): RouteHandler {
  return async (req: RequestContext): Promise<ResponseContext> => {
    const requestId = generateRequestId();

    try {
      const response = await handler(req);
      return {
        ...response,
        headers: {
          ...response.headers,
          "x-request-id": requestId,
        },
      };
    } catch (error) {
      const errorResponse = handleError(error, requestId, {
        method: req.method,
        path: req.path,
      });

      return {
        statusCode: getStatusCode(error),
        body: errorResponse,
        headers: {
          "content-type": "application/json",
          "x-request-id": requestId,
        },
      };
    }
  };
}

/**
 * Wrap a handler with authentication.
 */
export function withAuth(
  handler: (req: RequestContext, auth: AuthContext) => Promise<ResponseContext>,
): RouteHandler {
  return async (req: RequestContext): Promise<ResponseContext> => {
    const auth = await authenticate(req.headers["authorization"]);
    return handler(req, auth);
  };
}

/**
 * Wrap a handler with rate limiting.
 */
export function withRateLimit(
  handler: RouteHandler,
  limiter: RateLimiter,
): RouteHandler {
  return async (req: RequestContext): Promise<ResponseContext> => {
    // Use a client identifier from headers or a default
    const clientId =
      req.headers["x-client-id"] ??
      req.headers["x-forwarded-for"] ??
      "anonymous";

    limiter.check(clientId);

    const remaining = limiter.remaining(clientId);
    const response = await handler(req);

    return {
      ...response,
      headers: {
        ...response.headers,
        "x-ratelimit-remaining": String(remaining),
        "x-ratelimit-limit": String(limiter.getConfig().maxRequests),
      },
    };
  };
}

/**
 * Wrap a handler with request logging.
 */
export function withLogging(handler: RouteHandler): RouteHandler {
  return async (req: RequestContext): Promise<ResponseContext> => {
    const start = Date.now();

    const response = await handler(req);

    const duration = Date.now() - start;

    const logEntry = {
      method: req.method,
      path: req.path,
      statusCode: response.statusCode,
      durationMs: duration,
      timestamp: new Date().toISOString(),
    };

    // In a real application, this would go to a structured logger
    if (response.statusCode >= 400) {
      console.warn(JSON.stringify(logEntry));
    }

    return {
      ...response,
      headers: {
        ...response.headers,
        "x-response-time": `${duration}ms`,
      },
    };
  };
}

/**
 * Wrap a handler with request body validation using a Zod schema.
 */
export function withValidation(
  handler: RouteHandler,
  validate: (body: unknown) => unknown,
): RouteHandler {
  return async (req: RequestContext): Promise<ResponseContext> => {
    // Validate and replace body with parsed version
    const validated = validate(req.body);
    return handler({ ...req, body: validated });
  };
}

/**
 * Compose multiple middleware wrappers around a handler.
 */
export function compose(
  handler: RouteHandler,
  ...wrappers: Array<(h: RouteHandler) => RouteHandler>
): RouteHandler {
  let wrapped = handler;
  // Apply wrappers in reverse order so the first wrapper is the outermost
  for (let i = wrappers.length - 1; i >= 0; i--) {
    const wrapper = wrappers[i];
    if (wrapper) {
      wrapped = wrapper(wrapped);
    }
  }
  return wrapped;
}

/**
 * Create a CORS middleware that adds appropriate headers.
 */
export function withCors(
  handler: RouteHandler,
  allowedOrigins: string[] = ["*"],
): RouteHandler {
  return async (req: RequestContext): Promise<ResponseContext> => {
    const response = await handler(req);
    const origin = req.headers["origin"] ?? "*";
    const allowedOrigin = allowedOrigins.includes("*")
      ? "*"
      : allowedOrigins.includes(origin)
        ? origin
        : "";

    return {
      ...response,
      headers: {
        ...response.headers,
        "access-control-allow-origin": allowedOrigin,
        "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE",
        "access-control-allow-headers": "Content-Type, Authorization",
      },
    };
  };
}

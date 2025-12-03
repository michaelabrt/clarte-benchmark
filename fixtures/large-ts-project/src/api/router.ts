/**
 * Route definitions for the task management API.
 *
 * This module maps HTTP-like routes to handler functions.
 * In a real project this would integrate with Express/Fastify/Hono;
 * here we define a simple routing abstraction.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RouteParams {
  [key: string]: string;
}

export interface RequestContext {
  method: HttpMethod;
  path: string;
  params: RouteParams;
  query: Record<string, string>;
  body: unknown;
  headers: Record<string, string>;
}

export interface ResponseContext {
  statusCode: number;
  body: unknown;
  headers: Record<string, string>;
}

export type RouteHandler = (
  req: RequestContext,
) => Promise<ResponseContext>;

export interface Route {
  method: HttpMethod;
  pattern: string;
  handler: RouteHandler;
  description: string;
  requiresAuth: boolean;
}

/**
 * Simple pattern-based router.
 */
export class Router {
  private routes: Route[] = [];

  /**
   * Register a route.
   */
  add(
    method: HttpMethod,
    pattern: string,
    handler: RouteHandler,
    options: { description?: string; requiresAuth?: boolean } = {},
  ): void {
    this.routes.push({
      method,
      pattern,
      handler,
      description: options.description ?? "",
      requiresAuth: options.requiresAuth ?? true,
    });
  }

  /**
   * Convenience methods.
   */
  get(pattern: string, handler: RouteHandler, options?: { description?: string; requiresAuth?: boolean }): void {
    this.add("GET", pattern, handler, options);
  }

  post(pattern: string, handler: RouteHandler, options?: { description?: string; requiresAuth?: boolean }): void {
    this.add("POST", pattern, handler, options);
  }

  put(pattern: string, handler: RouteHandler, options?: { description?: string; requiresAuth?: boolean }): void {
    this.add("PUT", pattern, handler, options);
  }

  patch(pattern: string, handler: RouteHandler, options?: { description?: string; requiresAuth?: boolean }): void {
    this.add("PATCH", pattern, handler, options);
  }

  delete(pattern: string, handler: RouteHandler, options?: { description?: string; requiresAuth?: boolean }): void {
    this.add("DELETE", pattern, handler, options);
  }

  /**
   * Match a request to a route.
   * Returns the matched route and extracted path params, or null.
   */
  match(
    method: HttpMethod,
    path: string,
  ): { route: Route; params: RouteParams } | null {
    for (const route of this.routes) {
      if (route.method !== method) continue;

      const params = matchPattern(route.pattern, path);
      if (params !== null) {
        return { route, params };
      }
    }
    return null;
  }

  /**
   * Dispatch a request through the router.
   */
  async dispatch(req: RequestContext): Promise<ResponseContext> {
    const matched = this.match(req.method, req.path);

    if (!matched) {
      return {
        statusCode: 404,
        body: { error: { code: "NOT_FOUND", message: `Route ${req.method} ${req.path} not found` } },
        headers: { "content-type": "application/json" },
      };
    }

    req.params = matched.params;
    return matched.route.handler(req);
  }

  /**
   * Get all registered routes (useful for documentation).
   */
  getRoutes(): ReadonlyArray<Readonly<Route>> {
    return this.routes;
  }

  /**
   * Get the number of registered routes.
   */
  get routeCount(): number {
    return this.routes.length;
  }
}

/**
 * Match a URL pattern like "/tasks/:id/comments" against a path.
 * Returns extracted params or null if no match.
 */
export function matchPattern(
  pattern: string,
  path: string,
): RouteParams | null {
  const patternParts = pattern.split("/").filter(Boolean);
  const pathParts = path.split("/").filter(Boolean);

  if (patternParts.length !== pathParts.length) return null;

  const params: RouteParams = {};

  for (let i = 0; i < patternParts.length; i++) {
    const pp = patternParts[i]!;
    const pathPart = pathParts[i]!;

    if (pp.startsWith(":")) {
      params[pp.slice(1)] = pathPart;
    } else if (pp !== pathPart) {
      return null;
    }
  }

  return params;
}

/**
 * Create a success response.
 */
export function jsonResponse(
  body: unknown,
  statusCode = 200,
): ResponseContext {
  return {
    statusCode,
    body,
    headers: { "content-type": "application/json" },
  };
}

/**
 * Create a no-content response.
 */
export function noContentResponse(): ResponseContext {
  return {
    statusCode: 204,
    body: null,
    headers: {},
  };
}

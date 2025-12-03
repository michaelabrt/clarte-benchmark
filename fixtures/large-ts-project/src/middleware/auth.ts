import type { User, UserRole, AuthToken } from "../types.js";
import { validateToken } from "../services/user-service.js";
import {
  AuthenticationError,
  AuthorizationError,
} from "../errors.js";
import { hasMinimumRole } from "../models/user.js";

/**
 * Represents an authenticated request context.
 */
export interface AuthContext {
  user: User;
  token: string;
}

/**
 * Extract a bearer token from an Authorization header value.
 * Returns null if the header is missing or malformed.
 */
export function extractBearerToken(
  authHeader: string | undefined | null,
): string | null {
  if (!authHeader) return null;

  const parts = authHeader.split(" ");
  if (parts.length !== 2) return null;

  const scheme = parts[0];
  const token = parts[1];

  if (scheme?.toLowerCase() !== "bearer" || !token) return null;

  return token;
}

/**
 * Authenticate a request by validating the bearer token.
 */
export async function authenticate(
  authHeader: string | undefined | null,
): Promise<AuthContext> {
  const token = extractBearerToken(authHeader);
  if (!token) {
    throw new AuthenticationError(
      "Missing or malformed Authorization header",
    );
  }

  const user = await validateToken(token);
  return { user, token };
}

/**
 * Require a minimum role level for the authenticated user.
 */
export function requireRole(
  context: AuthContext,
  requiredRole: UserRole,
): void {
  if (!hasMinimumRole(context.user.role, requiredRole)) {
    throw new AuthorizationError(
      `This action requires at least '${requiredRole}' role`,
    );
  }
}

/**
 * Require that the authenticated user is the owner of a resource
 * OR has admin role.
 */
export function requireOwnerOrAdmin(
  context: AuthContext,
  ownerId: string,
): void {
  if (context.user.id !== ownerId && context.user.role !== "admin") {
    throw new AuthorizationError(
      "You must be the owner or an admin to perform this action",
    );
  }
}

/**
 * Create a simple JWT-like token string (not cryptographically secure).
 * For benchmarking purposes only.
 */
export function createTokenPayload(
  userId: string,
  role: UserRole,
  expiresIn: number,
): string {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = btoa(
    JSON.stringify({
      sub: userId,
      role,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + expiresIn,
    }),
  );
  const signature = btoa(`fake_signature_${userId}`);
  return `${header}.${payload}.${signature}`;
}

/**
 * Parse a JWT-like token and extract the payload.
 * Returns null if parsing fails.
 */
export function parseTokenPayload(
  token: string,
): { sub: string; role: UserRole; iat: number; exp: number } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const payloadPart = parts[1];
    if (!payloadPart) return null;

    const payload = JSON.parse(atob(payloadPart)) as {
      sub?: string;
      role?: string;
      iat?: number;
      exp?: number;
    };

    if (
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    return payload as { sub: string; role: UserRole; iat: number; exp: number };
  } catch {
    return null;
  }
}

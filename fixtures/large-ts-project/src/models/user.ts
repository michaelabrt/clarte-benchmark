import type {
  User,
  UserRole,
  CreateUserDto,
  UpdateUserDto,
} from "../types.js";

let userIdCounter = 0;

function generateUserId(): string {
  userIdCounter++;
  return `user-${userIdCounter.toString().padStart(6, "0")}`;
}

/**
 * Reset the ID counter (useful in tests).
 */
export function resetUserIdCounter(): void {
  userIdCounter = 0;
}

/**
 * Simple password hashing (NOT cryptographically secure, for benchmarking only).
 * In a real application you would use bcrypt, argon2, etc.
 */
export function hashPassword(password: string): string {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = ((hash << 5) - hash + char) | 0;
  }
  // Encode as a hex-like string with a prefix
  const positiveHash = Math.abs(hash);
  return `hashed_${positiveHash.toString(16).padStart(8, "0")}`;
}

/**
 * Verify a password against a stored hash.
 */
export function verifyPassword(
  password: string,
  hashedPassword: string,
): boolean {
  return hashPassword(password) === hashedPassword;
}

/**
 * Create a new User from a DTO.
 */
export function createUser(dto: CreateUserDto): User {
  const now = new Date();
  return {
    id: generateUserId(),
    email: dto.email.toLowerCase().trim(),
    name: dto.name.trim(),
    role: dto.role ?? "member",
    hashedPassword: hashPassword(dto.password),
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    isActive: true,
  };
}

/**
 * Apply an update DTO to an existing user.
 */
export function applyUserUpdate(user: User, dto: UpdateUserDto): User {
  const updated: User = { ...user, updatedAt: new Date() };

  if (dto.email !== undefined) updated.email = dto.email.toLowerCase().trim();
  if (dto.name !== undefined) updated.name = dto.name.trim();
  if (dto.role !== undefined) updated.role = dto.role;
  if (dto.isActive !== undefined) updated.isActive = dto.isActive;

  return updated;
}

/**
 * Record a login for a user.
 */
export function recordLogin(user: User): User {
  return { ...user, lastLoginAt: new Date() };
}

/**
 * Check if a user has the specified minimum role level.
 * Hierarchy: admin > member > viewer
 */
export function hasMinimumRole(
  userRole: UserRole,
  requiredRole: UserRole,
): boolean {
  const hierarchy: Record<UserRole, number> = {
    viewer: 0,
    member: 1,
    admin: 2,
  };
  return hierarchy[userRole] >= hierarchy[requiredRole];
}

/**
 * Serialize a user for API responses (excludes password hash).
 */
export function serializeUser(user: User): Record<string, unknown> {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    isActive: user.isActive,
  };
}

/**
 * Format a user's display name with their role badge.
 */
export function displayName(user: User): string {
  const roleBadge: Record<UserRole, string> = {
    admin: "[Admin]",
    member: "[Member]",
    viewer: "[Viewer]",
  };
  return `${user.name} ${roleBadge[user.role]}`;
}

/**
 * Check if an email is already used by another user.
 */
export function isEmailTaken(
  email: string,
  users: User[],
  excludeUserId?: string,
): boolean {
  const normalized = email.toLowerCase().trim();
  return users.some(
    (u) => u.email === normalized && u.id !== excludeUserId,
  );
}

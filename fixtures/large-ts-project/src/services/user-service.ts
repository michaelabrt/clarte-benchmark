import type {
  User,
  CreateUserDto,
  UpdateUserDto,
  LoginDto,
  AuthToken,
  PaginatedResult,
  PaginationParams,
} from "../types.js";
import {
  createUser,
  applyUserUpdate,
  verifyPassword,
  recordLogin,
  isEmailTaken,
} from "../models/user.js";
import {
  NotFoundError,
  ConflictError,
  AuthenticationError,
  AuthorizationError,
  ValidationError,
} from "../errors.js";

/**
 * In-memory user storage.
 */
const users: Map<string, User> = new Map();

/**
 * In-memory token storage.
 */
const tokens: Map<string, AuthToken> = new Map();

/**
 * Clear all users and tokens (useful in tests).
 */
export function clearUsers(): void {
  users.clear();
  tokens.clear();
}

/**
 * Get the total number of users.
 */
export function getUserCount(): number {
  return users.size;
}

/**
 * Register a new user.
 */
export async function registerUser(dto: CreateUserDto): Promise<User> {
  const allUsers = Array.from(users.values());
  if (isEmailTaken(dto.email, allUsers)) {
    throw new ConflictError(
      `A user with email '${dto.email}' already exists`,
    );
  }

  const user = createUser(dto);
  users.set(user.id, user);
  return user;
}

/**
 * Get a user by ID.
 */
export async function getUserById(id: string): Promise<User> {
  const user = users.get(id);
  if (!user) {
    throw new NotFoundError("User", id);
  }
  return user;
}

/**
 * Get a user by email.
 */
export async function getUserByEmail(email: string): Promise<User | null> {
  const normalized = email.toLowerCase().trim();
  for (const user of users.values()) {
    if (user.email === normalized) return user;
  }
  return null;
}

/**
 * Update a user.
 */
export async function updateUser(
  id: string,
  dto: UpdateUserDto,
  requesterId: string,
): Promise<User> {
  const existing = await getUserById(id);
  const requester = await getUserById(requesterId);

  // Only admins or the user themselves can update a profile
  if (requester.role !== "admin" && requesterId !== id) {
    throw new AuthorizationError(
      "You can only update your own profile",
    );
  }

  // Only admins can change roles
  if (dto.role !== undefined && requester.role !== "admin") {
    throw new AuthorizationError("Only admins can change user roles");
  }

  // Check email uniqueness if changing email
  if (dto.email !== undefined) {
    const allUsers = Array.from(users.values());
    if (isEmailTaken(dto.email, allUsers, id)) {
      throw new ConflictError(
        `A user with email '${dto.email}' already exists`,
      );
    }
  }

  const updated = applyUserUpdate(existing, dto);
  users.set(id, updated);
  return updated;
}

/**
 * Delete a user.
 */
export async function deleteUser(
  id: string,
  requesterId: string,
): Promise<void> {
  await getUserById(id); // Verify user exists
  const requester = await getUserById(requesterId);

  if (requester.role !== "admin" && requesterId !== id) {
    throw new AuthorizationError(
      "Only admins can delete other users",
    );
  }

  users.delete(id);

  // Remove associated tokens
  for (const [tokenId, token] of tokens.entries()) {
    if (token.userId === id) {
      tokens.delete(tokenId);
    }
  }
}

/**
 * Authenticate a user and return a token.
 */
export async function login(dto: LoginDto): Promise<AuthToken> {
  const user = await getUserByEmail(dto.email);
  if (!user) {
    throw new AuthenticationError("Invalid email or password");
  }

  if (!user.isActive) {
    throw new AuthenticationError("Account is deactivated");
  }

  if (!verifyPassword(dto.password, user.hashedPassword)) {
    throw new AuthenticationError("Invalid email or password");
  }

  // Record the login
  const updatedUser = recordLogin(user);
  users.set(user.id, updatedUser);

  // Generate a token
  const token = generateToken(user.id);
  tokens.set(token.token, token);
  return token;
}

/**
 * Validate a token and return the associated user.
 */
export async function validateToken(
  tokenString: string,
): Promise<User> {
  const token = tokens.get(tokenString);
  if (!token) {
    throw new AuthenticationError("Invalid token");
  }

  if (token.expiresAt < new Date()) {
    tokens.delete(tokenString);
    throw new AuthenticationError("Token expired");
  }

  return getUserById(token.userId);
}

/**
 * Revoke a token (logout).
 */
export async function logout(tokenString: string): Promise<void> {
  tokens.delete(tokenString);
}

/**
 * List users with pagination.
 */
export async function listUsers(
  pagination: PaginationParams = { page: 1, pageSize: 20 },
): Promise<PaginatedResult<User>> {
  const allUsers = Array.from(users.values());

  // Sort by creation date (newest first)
  allUsers.sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );

  const total = allUsers.length;
  const totalPages = Math.ceil(total / pagination.pageSize);
  const start = (pagination.page - 1) * pagination.pageSize;
  const items = allUsers.slice(start, start + pagination.pageSize);

  return {
    items,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages,
  };
}

/**
 * Deactivate a user (soft delete).
 */
export async function deactivateUser(
  id: string,
  requesterId: string,
): Promise<User> {
  return updateUser(id, { isActive: false }, requesterId);
}

/**
 * Reactivate a user.
 */
export async function reactivateUser(
  id: string,
  requesterId: string,
): Promise<User> {
  return updateUser(id, { isActive: true }, requesterId);
}

// --- Internal helpers ---

function generateToken(userId: string): AuthToken {
  const tokenValue = `tok_${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const expiresAt = new Date(Date.now() + 3600 * 1000); // 1 hour

  return {
    token: tokenValue,
    userId,
    expiresAt,
  };
}

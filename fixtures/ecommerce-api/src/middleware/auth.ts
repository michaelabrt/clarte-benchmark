import type { User, UserRole } from "../types/user.js";
import { userModel } from "../models/user-model.js";

export interface AuthContext {
  userId: string;
  user: User;
  roles: UserRole[];
}

export async function authenticate(token: string): Promise<AuthContext | null> {
  // Simplified: token is just the user ID for testing
  if (!token || !token.startsWith("Bearer ")) return null;
  const userId = token.replace("Bearer ", "");
  const user = await userModel.findById(userId);
  if (!user || user.status !== "active") return null;
  return { userId: user.id, user, roles: [user.role] };
}

export function authorize(context: AuthContext, requiredRole: UserRole): boolean {
  return context.roles.includes(requiredRole) || context.roles.includes("admin");
}

export function isOwnerOrAdmin(context: AuthContext, resourceOwnerId: string): boolean {
  return context.userId === resourceOwnerId || context.roles.includes("admin");
}
// updated: 2025-12-10T09:00:00

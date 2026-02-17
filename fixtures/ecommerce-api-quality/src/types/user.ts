import type { ID, Timestamps } from "./common.js";

export type UserRole = "customer" | "admin" | "vendor";
export type UserStatus = "active" | "inactive" | "suspended" | "pending_verification";

export interface Address {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface User extends Timestamps {
  id: ID;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  address?: Address;
  phone?: string;
  avatarUrl?: string;
  lastLoginAt?: string;
}

export interface CreateUserInput {
  email: string;
  name: string;
  password: string;
  role?: UserRole;
  address?: Address;
  phone?: string;
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  address?: Address;
  phone?: string;
  avatarUrl?: string;
}

export interface UserPreferences {
  userId: ID;
  emailNotifications: boolean;
  pushNotifications: boolean;
  currency: string;
  language: string;
  theme: "light" | "dark";
}

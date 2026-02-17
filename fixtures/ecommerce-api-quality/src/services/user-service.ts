import type { User, CreateUserInput, UpdateUserInput } from "../types/user.js";
import type { ID } from "../types/common.js";
import { userModel } from "../models/user-model.js";
import { hashPassword } from "../utils/crypto.js";
import { isValidEmail, isValidPassword } from "../utils/validators.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("UserService");

export class UserService {
  async createUser(input: CreateUserInput): Promise<User> {
    if (!isValidEmail(input.email)) {
      throw new Error("Invalid email address");
    }
    if (!isValidPassword(input.password)) {
      throw new Error("Password must be at least 8 characters with uppercase and number");
    }

    const existing = await userModel.findByEmail(input.email);
    if (existing) {
      throw new Error("Email already registered");
    }

    const passwordHash = hashPassword(input.password);
    logger.info("Creating user", { email: input.email });

    return userModel.create({
      email: input.email,
      name: input.name,
      role: input.role ?? "customer",
      status: "pending_verification",
      address: input.address,
      phone: input.phone,
    } as Omit<User, "id" | "createdAt" | "updatedAt">);
  }

  async getUserById(id: ID): Promise<User> {
    const user = await userModel.findById(id);
    if (!user) throw new Error(`User not found: ${id}`);
    return user;
  }

  async updateUser(id: ID, input: UpdateUserInput): Promise<User> {
    if (input.email && !isValidEmail(input.email)) {
      throw new Error("Invalid email address");
    }
    const updated = await userModel.update(id, input);
    if (!updated) throw new Error(`User not found: ${id}`);
    logger.info("Updated user", { id });
    return updated;
  }

  async deactivateUser(id: ID): Promise<User> {
    const updated = await userModel.update(id, { status: "inactive" });
    if (!updated) throw new Error(`User not found: ${id}`);
    logger.info("Deactivated user", { id });
    return updated;
  }

  async activateUser(id: ID): Promise<User> {
    const updated = await userModel.update(id, { status: "active" });
    if (!updated) throw new Error(`User not found: ${id}`);
    return updated;
  }

  async listUsers(): Promise<User[]> {
    return userModel.findAll();
  }
}

export const userService = new UserService();
// updated: 2025-12-10T09:00:00

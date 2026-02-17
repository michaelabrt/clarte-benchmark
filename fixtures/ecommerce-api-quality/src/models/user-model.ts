import { BaseModel } from "./base-model.js";
import type { User } from "../types/user.js";

export class UserModel extends BaseModel<User> {
  async findByEmail(email: string): Promise<User | null> {
    const users = await this.findWhere((u) => u.email === email);
    return users[0] ?? null;
  }

  async findByRole(role: string): Promise<User[]> {
    return this.findWhere((u) => u.role === role);
  }

  async findActive(): Promise<User[]> {
    return this.findWhere((u) => u.status === "active");
  }
}

export const userModel = new UserModel();

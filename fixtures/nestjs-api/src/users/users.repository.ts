import { Injectable } from "@nestjs/common";
import type { User } from "../shared/types";
import { generateId } from "../shared/utils";

@Injectable()
export class UsersRepository {
  private readonly users: Map<string, User> = new Map();

  findById(id: string): User | undefined {
    return this.users.get(id);
  }

  findAll(): User[] {
    return Array.from(this.users.values());
  }

  save(data: Omit<User, "id">): User {
    const user: User = { ...data, id: generateId() };
    this.users.set(user.id, user);
    return user;
  }

  delete(id: string): boolean {
    return this.users.delete(id);
  }
}

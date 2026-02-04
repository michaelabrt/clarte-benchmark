import { Injectable } from "@nestjs/common";
import { UsersRepository } from "./users.repository";
import type { User } from "../shared/types";
import { NotFoundError } from "../shared/types";

@Injectable()
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}

  createUser(name: string, email: string): User {
    return this.repo.save({ name, email });
  }

  getUser(id: string): User {
    const user = this.repo.findById(id);
    // BUG: missing guard - should throw NotFoundError when user is undefined
    return user as User;
  }

  listUsers(): User[] {
    return this.repo.findAll();
  }

  deleteUser(id: string): void {
    const deleted = this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError(id);
    }
  }
}

import { describe, it, expect, beforeEach } from "vitest";
import { UsersService } from "../users/users.service";
import { UsersRepository } from "../users/users.repository";
import { NotFoundError } from "../shared/types";

describe("UsersService", () => {
  let repo: UsersRepository;
  let service: UsersService;

  beforeEach(() => {
    repo = new UsersRepository();
    service = new UsersService(repo);
  });

  it("creates a user", () => {
    const user = service.createUser("Alice", "alice@example.com");
    expect(user.name).toBe("Alice");
    expect(user.email).toBe("alice@example.com");
    expect(user.id).toBeDefined();
  });

  it("gets a user by id", () => {
    const created = service.createUser("Bob", "bob@example.com");
    const found = service.getUser(created.id);
    expect(found.name).toBe("Bob");
  });

  it("throws NotFoundError when user does not exist", () => {
    expect(() => service.getUser("nonexistent")).toThrow(NotFoundError);
  });

  it("lists all users", () => {
    service.createUser("Alice", "alice@example.com");
    service.createUser("Bob", "bob@example.com");
    expect(service.listUsers()).toHaveLength(2);
  });

  it("deletes a user", () => {
    const user = service.createUser("Alice", "alice@example.com");
    service.deleteUser(user.id);
    expect(service.listUsers()).toHaveLength(0);
  });

  it("throws when deleting nonexistent user", () => {
    expect(() => service.deleteUser("nonexistent")).toThrow(NotFoundError);
  });
});

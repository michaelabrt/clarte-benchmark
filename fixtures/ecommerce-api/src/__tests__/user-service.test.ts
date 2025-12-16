import { describe, it, expect, beforeEach } from "vitest";
import { UserService } from "../services/user-service.js";
import { userModel } from "../models/user-model.js";

describe("UserService", () => {
  const userService = new UserService();

  beforeEach(() => {
    userModel.clear();
  });

  it("creates a user with valid input", async () => {
    const user = await userService.createUser({
      email: "test@example.com",
      name: "Test User",
      password: "Password1",
    });

    expect(user.email).toBe("test@example.com");
    expect(user.name).toBe("Test User");
    expect(user.status).toBe("pending_verification");
    expect(user.role).toBe("customer");
  });

  it("rejects invalid email", async () => {
    await expect(
      userService.createUser({ email: "not-valid", name: "Test", password: "Password1" }),
    ).rejects.toThrow("Invalid email");
  });

  it("rejects weak password", async () => {
    await expect(
      userService.createUser({ email: "test@example.com", name: "Test", password: "weak" }),
    ).rejects.toThrow("Password must be");
  });

  it("rejects duplicate email", async () => {
    await userService.createUser({ email: "dupe@example.com", name: "First", password: "Password1" });
    await expect(
      userService.createUser({ email: "dupe@example.com", name: "Second", password: "Password1" }),
    ).rejects.toThrow("already registered");
  });

  it("gets a user by ID", async () => {
    const created = await userService.createUser({ email: "get@example.com", name: "Get User", password: "Password1" });
    const fetched = await userService.getUserById(created.id);
    expect(fetched.email).toBe("get@example.com");
  });

  it("updates a user", async () => {
    const user = await userService.createUser({ email: "update@example.com", name: "Before", password: "Password1" });
    const updated = await userService.updateUser(user.id, { name: "After" });
    expect(updated.name).toBe("After");
  });

  it("deactivates and activates a user", async () => {
    const user = await userService.createUser({ email: "toggle@example.com", name: "Toggle", password: "Password1" });
    const deactivated = await userService.deactivateUser(user.id);
    expect(deactivated.status).toBe("inactive");
    const activated = await userService.activateUser(user.id);
    expect(activated.status).toBe("active");
  });

  it("lists all users", async () => {
    await userService.createUser({ email: "a@example.com", name: "A", password: "Password1" });
    await userService.createUser({ email: "b@example.com", name: "B", password: "Password1" });
    const users = await userService.listUsers();
    expect(users).toHaveLength(2);
  });
});
// updated: 2026-02-15T16:00:00

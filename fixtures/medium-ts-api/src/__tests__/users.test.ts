import { describe, it, expect, vi, beforeEach } from "vitest";
import { UsersResource } from "../resources/users.js";
import { ApiClient } from "../client.js";
import { ValidationError } from "../errors.js";

describe("UsersResource", () => {
  let mockClient: ApiClient;
  let users: UsersResource;

  beforeEach(() => {
    mockClient = {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      paginate: vi.fn(),
    } as unknown as ApiClient;
    users = new UsersResource(mockClient);
  });

  it("lists users with default pagination", async () => {
    const mockResponse = { data: [], total: 0, page: 1, pageSize: 20, hasMore: false };
    vi.mocked(mockClient.paginate).mockResolvedValue(mockResponse);

    const result = await users.list();
    expect(mockClient.paginate).toHaveBeenCalledWith("/users", { page: 1, pageSize: 20 });
    expect(result).toEqual(mockResponse);
  });

  it("gets a user by id", async () => {
    const mockUser = { data: { id: "123", name: "Test" }, status: 200, headers: {} };
    vi.mocked(mockClient.get).mockResolvedValue(mockUser);

    const result = await users.get("123");
    expect(mockClient.get).toHaveBeenCalledWith("/users/123");
    expect(result.data).toEqual({ id: "123", name: "Test" });
  });

  it("creates a user with valid input", async () => {
    const input = { email: "test@example.com", name: "Test User" };
    const mockResponse = { data: { id: "new-id", ...input, role: "user" }, status: 201, headers: {} };
    vi.mocked(mockClient.post).mockResolvedValue(mockResponse);

    await users.create(input);
    expect(mockClient.post).toHaveBeenCalledWith("/users", {
      email: "test@example.com",
      name: "Test User",
      role: "user",
    });
  });

  it("throws ValidationError for invalid email", async () => {
    await expect(users.create({ email: "not-an-email", name: "Test" }))
      .rejects.toThrow(ValidationError);
  });

  it("updates a user", async () => {
    const input = { name: "Updated Name" };
    vi.mocked(mockClient.patch).mockResolvedValue({ data: {}, status: 200, headers: {} });

    await users.update("123", input);
    expect(mockClient.patch).toHaveBeenCalledWith("/users/123", input);
  });

  it("deletes a user", async () => {
    vi.mocked(mockClient.delete).mockResolvedValue({ data: undefined, status: 204, headers: {} });

    await users.delete("123");
    expect(mockClient.delete).toHaveBeenCalledWith("/users/123");
  });
});

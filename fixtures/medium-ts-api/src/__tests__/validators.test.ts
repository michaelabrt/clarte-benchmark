import { describe, it, expect } from "vitest";
import {
  userSchema,
  createUserSchema,
  updateUserSchema,
  postSchema,
  createPostSchema,
  commentSchema,
  createCommentSchema,
} from "../utils/validators.js";

describe("userSchema", () => {
  it("validates a valid user", () => {
    const result = userSchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      email: "user@example.com",
      name: "Test User",
      role: "user",
      createdAt: "2024-01-01T00:00:00.000Z",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = userSchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      email: "not-an-email",
      name: "Test User",
      role: "user",
      createdAt: "2024-01-01T00:00:00.000Z",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid role", () => {
    const result = userSchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      email: "user@example.com",
      name: "Test User",
      role: "superadmin",
      createdAt: "2024-01-01T00:00:00.000Z",
    });
    expect(result.success).toBe(false);
  });
});

describe("createUserSchema", () => {
  it("validates with defaults", () => {
    const result = createUserSchema.safeParse({
      email: "user@example.com",
      name: "Test User",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.role).toBe("user");
    }
  });

  it("rejects empty name", () => {
    const result = createUserSchema.safeParse({
      email: "user@example.com",
      name: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("updateUserSchema", () => {
  it("allows partial updates", () => {
    const result = updateUserSchema.safeParse({ name: "Updated" });
    expect(result.success).toBe(true);
  });

  it("allows empty object", () => {
    const result = updateUserSchema.safeParse({});
    expect(result.success).toBe(true);
  });
});

describe("postSchema", () => {
  it("validates a valid post", () => {
    const result = postSchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      title: "Test Post",
      content: "Post content here",
      authorId: "550e8400-e29b-41d4-a716-446655440001",
      tags: ["test", "post"],
      published: true,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-02T00:00:00.000Z",
    });
    expect(result.success).toBe(true);
  });
});

describe("createPostSchema", () => {
  it("validates with defaults", () => {
    const result = createPostSchema.safeParse({
      title: "New Post",
      content: "Post content",
      authorId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.tags).toEqual([]);
      expect(result.data.published).toBe(false);
    }
  });

  it("rejects empty title", () => {
    const result = createPostSchema.safeParse({
      title: "",
      content: "Content",
      authorId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(result.success).toBe(false);
  });
});

describe("commentSchema", () => {
  it("validates a valid comment", () => {
    const result = commentSchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      postId: "550e8400-e29b-41d4-a716-446655440001",
      authorId: "550e8400-e29b-41d4-a716-446655440002",
      body: "Great post!",
      createdAt: "2024-01-01T00:00:00.000Z",
    });
    expect(result.success).toBe(true);
  });
});

describe("createCommentSchema", () => {
  it("rejects empty body", () => {
    const result = createCommentSchema.safeParse({
      postId: "550e8400-e29b-41d4-a716-446655440000",
      authorId: "550e8400-e29b-41d4-a716-446655440001",
      body: "",
    });
    expect(result.success).toBe(false);
  });
});

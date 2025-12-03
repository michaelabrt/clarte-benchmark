import { describe, it, expect } from "vitest";
import { ZodError } from "zod";
import {
  validateCreateTask,
  validateUpdateTask,
  validateCreateProject,
  validateCreateUser,
  validatePagination,
  isValidEmail,
  validatePassword,
  sanitizeString,
  isUuidV4,
} from "../utils/validators.js";

describe("validators", () => {
  describe("validateCreateTask", () => {
    it("should accept a valid task DTO", () => {
      const result = validateCreateTask({
        title: "My task",
        description: "Task description",
        priority: "medium",
        projectId: "proj-001",
      });
      expect(result.title).toBe("My task");
      expect(result.priority).toBe("medium");
    });

    it("should reject an empty title", () => {
      expect(() =>
        validateCreateTask({
          title: "",
          description: "desc",
          priority: "medium",
          projectId: "proj-001",
        }),
      ).toThrow(ZodError);
    });

    it("should reject an invalid priority", () => {
      expect(() =>
        validateCreateTask({
          title: "Task",
          description: "desc",
          priority: "ultra",
          projectId: "proj-001",
        }),
      ).toThrow(ZodError);
    });

    it("should accept optional fields", () => {
      const result = validateCreateTask({
        title: "Task with extras",
        description: "desc",
        priority: "high",
        projectId: "proj-001",
        assigneeId: "user-001",
        tags: ["backend"],
        estimatedHours: 4,
      });
      expect(result.assigneeId).toBe("user-001");
      expect(result.tags).toEqual(["backend"]);
      expect(result.estimatedHours).toBe(4);
    });

    it("should reject too many tags", () => {
      const tags = Array.from({ length: 25 }, (_, i) => `tag-${i}`);
      expect(() =>
        validateCreateTask({
          title: "Task",
          description: "desc",
          priority: "low",
          projectId: "proj-001",
          tags,
        }),
      ).toThrow(ZodError);
    });
  });

  describe("validateUpdateTask", () => {
    it("should accept an empty update (no changes)", () => {
      const result = validateUpdateTask({});
      expect(result).toEqual({});
    });

    it("should accept partial updates", () => {
      const result = validateUpdateTask({
        title: "Updated",
        priority: "critical",
      });
      expect(result.title).toBe("Updated");
      expect(result.priority).toBe("critical");
    });

    it("should accept nullable fields", () => {
      const result = validateUpdateTask({
        assigneeId: null,
        dueDate: null,
      });
      expect(result.assigneeId).toBeNull();
      expect(result.dueDate).toBeNull();
    });
  });

  describe("validateCreateProject", () => {
    it("should accept a valid project DTO", () => {
      const result = validateCreateProject({
        name: "My Project",
        description: "A test project",
        ownerId: "user-001",
      });
      expect(result.name).toBe("My Project");
    });

    it("should reject a project with an empty name", () => {
      expect(() =>
        validateCreateProject({
          name: "",
          description: "desc",
          ownerId: "user-001",
        }),
      ).toThrow(ZodError);
    });
  });

  describe("validateCreateUser", () => {
    it("should accept a valid user DTO", () => {
      const result = validateCreateUser({
        email: "test@example.com",
        name: "Test User",
        password: "Password1",
      });
      expect(result.email).toBe("test@example.com");
    });

    it("should reject an invalid email", () => {
      expect(() =>
        validateCreateUser({
          email: "not-an-email",
          name: "Test",
          password: "Password1",
        }),
      ).toThrow(ZodError);
    });

    it("should reject a weak password", () => {
      expect(() =>
        validateCreateUser({
          email: "test@example.com",
          name: "Test",
          password: "short",
        }),
      ).toThrow(ZodError);
    });
  });

  describe("validatePagination", () => {
    it("should apply defaults", () => {
      const result = validatePagination({});
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(20);
    });

    it("should accept custom values", () => {
      const result = validatePagination({ page: 3, pageSize: 50 });
      expect(result.page).toBe(3);
      expect(result.pageSize).toBe(50);
    });

    it("should reject a page size over 100", () => {
      expect(() =>
        validatePagination({ page: 1, pageSize: 200 }),
      ).toThrow(ZodError);
    });
  });

  describe("isValidEmail", () => {
    it("should return true for valid emails", () => {
      expect(isValidEmail("user@example.com")).toBe(true);
      expect(isValidEmail("user+tag@sub.domain.co")).toBe(true);
    });

    it("should return false for invalid emails", () => {
      expect(isValidEmail("")).toBe(false);
      expect(isValidEmail("not-email")).toBe(false);
      expect(isValidEmail("@domain.com")).toBe(false);
    });
  });

  describe("validatePassword", () => {
    it("should return empty array for a strong password", () => {
      expect(validatePassword("StrongPass1")).toEqual([]);
    });

    it("should return issues for a weak password", () => {
      const issues = validatePassword("abc");
      expect(issues.length).toBeGreaterThan(0);
    });

    it("should require uppercase letter", () => {
      const issues = validatePassword("alllowercase1");
      expect(issues.some((i) => i.includes("uppercase"))).toBe(true);
    });

    it("should require a digit", () => {
      const issues = validatePassword("NoDigitsHere");
      expect(issues.some((i) => i.includes("digit"))).toBe(true);
    });
  });

  describe("sanitizeString", () => {
    it("should trim whitespace", () => {
      expect(sanitizeString("  hello  ")).toBe("hello");
    });

    it("should remove control characters", () => {
      expect(sanitizeString("hello\x00world")).toBe("helloworld");
      expect(sanitizeString("line\x1Bend")).toBe("lineend");
    });

    it("should leave normal strings unchanged", () => {
      expect(sanitizeString("Normal string 123!")).toBe(
        "Normal string 123!",
      );
    });
  });

  describe("isUuidV4", () => {
    it("should accept a valid UUID v4", () => {
      expect(isUuidV4("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    });

    it("should reject an invalid UUID", () => {
      expect(isUuidV4("not-a-uuid")).toBe(false);
      expect(isUuidV4("")).toBe(false);
    });

    it("should be case-insensitive", () => {
      expect(isUuidV4("550E8400-E29B-41D4-A716-446655440000")).toBe(true);
    });
  });
});

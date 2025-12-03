import { z } from "zod";
import type {
  CreateTaskDto,
  CreateProjectDto,
  CreateUserDto,
  UpdateTaskDto,
  UpdateProjectDto,
  UpdateUserDto,
  PaginationParams,
  TaskFilter,
} from "../types.js";

// --- Zod schemas ---

export const emailSchema = z
  .string()
  .min(1, "Email is required")
  .email("Invalid email format")
  .max(255, "Email must not exceed 255 characters");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must not exceed 128 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one digit");

export const nameSchema = z
  .string()
  .min(1, "Name is required")
  .max(200, "Name must not exceed 200 characters")
  .regex(/^[a-zA-Z0-9\s\-_.]+$/, "Name contains invalid characters");

export const slugSchema = z
  .string()
  .min(1, "Slug is required")
  .max(100, "Slug must not exceed 100 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug format");

export const idSchema = z
  .string()
  .min(1, "ID is required")
  .max(64, "ID must not exceed 64 characters");

export const tagSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-z0-9\-]+$/, "Tags must be lowercase alphanumeric with hyphens");

export const taskStatusSchema = z.enum([
  "todo",
  "in-progress",
  "review",
  "done",
]);

export const taskPrioritySchema = z.enum(["low", "medium", "high", "critical"]);

export const userRoleSchema = z.enum(["admin", "member", "viewer"]);

// --- DTO validation schemas ---

export const createTaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(500, "Title too long"),
  description: z.string().max(10_000, "Description too long"),
  priority: taskPrioritySchema,
  projectId: idSchema,
  assigneeId: idSchema.optional(),
  tags: z.array(tagSchema).max(20, "Too many tags").optional(),
  dueDate: z.string().datetime().optional(),
  estimatedHours: z.number().min(0).max(10_000).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().max(10_000).optional(),
  priority: taskPrioritySchema.optional(),
  status: taskStatusSchema.optional(),
  assigneeId: idSchema.nullable().optional(),
  tags: z.array(tagSchema).max(20).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  estimatedHours: z.number().min(0).max(10_000).nullable().optional(),
});

export const createProjectSchema = z.object({
  name: nameSchema,
  description: z.string().max(5000, "Description too long"),
  ownerId: idSchema,
});

export const updateProjectSchema = z.object({
  name: nameSchema.optional(),
  description: z.string().max(5000).optional(),
  isArchived: z.boolean().optional(),
});

export const createUserSchema = z.object({
  email: emailSchema,
  name: nameSchema,
  password: passwordSchema,
  role: userRoleSchema.optional(),
});

export const updateUserSchema = z.object({
  email: emailSchema.optional(),
  name: nameSchema.optional(),
  role: userRoleSchema.optional(),
  isActive: z.boolean().optional(),
});

export const paginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

export const taskFilterSchema = z.object({
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  assigneeId: idSchema.optional(),
  projectId: idSchema.optional(),
  tags: z.array(tagSchema).optional(),
  dueBefore: z
    .string()
    .datetime()
    .transform((s) => new Date(s))
    .optional(),
  dueAfter: z
    .string()
    .datetime()
    .transform((s) => new Date(s))
    .optional(),
});

// --- Validation functions ---

export function validateCreateTask(data: unknown): CreateTaskDto {
  return createTaskSchema.parse(data);
}

export function validateUpdateTask(data: unknown): UpdateTaskDto {
  return updateTaskSchema.parse(data);
}

export function validateCreateProject(data: unknown): CreateProjectDto {
  return createProjectSchema.parse(data);
}

export function validateUpdateProject(data: unknown): UpdateProjectDto {
  return updateProjectSchema.parse(data);
}

export function validateCreateUser(data: unknown): CreateUserDto {
  return createUserSchema.parse(data);
}

export function validateUpdateUser(data: unknown): UpdateUserDto {
  return updateUserSchema.parse(data);
}

export function validatePagination(data: unknown): PaginationParams {
  return paginationSchema.parse(data);
}

export function validateTaskFilter(data: unknown): TaskFilter {
  return taskFilterSchema.parse(data);
}

/**
 * Validate an email address. Returns true if valid, false otherwise.
 */
export function isValidEmail(email: string): boolean {
  return emailSchema.safeParse(email).success;
}

/**
 * Validate a password against security requirements.
 * Returns a list of issues, or an empty array if valid.
 */
export function validatePassword(password: string): string[] {
  const result = passwordSchema.safeParse(password);
  if (result.success) return [];
  return result.error.issues.map((i) => i.message);
}

/**
 * Sanitize a string by trimming whitespace and removing control characters.
 */
export function sanitizeString(input: string): string {
  // eslint-disable-next-line no-control-regex
  return input.trim().replace(/[\x00-\x1F\x7F]/g, "");
}

/**
 * Check if a string could be a valid UUID v4.
 */
export function isUuidV4(input: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    input,
  );
}

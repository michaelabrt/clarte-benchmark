/** Core domain types for the task management API */

export type TaskStatus = "todo" | "in-progress" | "review" | "done";

export type TaskPriority = "low" | "medium" | "high" | "critical";

export type UserRole = "admin" | "member" | "viewer";

export type NotificationType = "task-assigned" | "task-updated" | "project-invite" | "mention";

export type NotificationChannel = "email" | "webhook";

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  projectId: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  dueDate: Date | null;
  estimatedHours: number | null;
  completedAt: Date | null;
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string;
  ownerId: string;
  memberIds: string[];
  createdAt: Date;
  updatedAt: Date;
  isArchived: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  hashedPassword: string;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
  isActive: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  channel: NotificationChannel;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  sentAt: Date;
  readAt: Date | null;
}

// --- DTOs ---

export interface CreateTaskDto {
  title: string;
  description: string;
  priority: TaskPriority;
  projectId: string;
  assigneeId?: string;
  tags?: string[];
  dueDate?: string;
  estimatedHours?: number;
}

export interface UpdateTaskDto {
  title?: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  assigneeId?: string | null;
  tags?: string[];
  dueDate?: string | null;
  estimatedHours?: number | null;
}

export interface CreateProjectDto {
  name: string;
  description: string;
  ownerId: string;
}

export interface UpdateProjectDto {
  name?: string;
  description?: string;
  isArchived?: boolean;
}

export interface CreateUserDto {
  email: string;
  name: string;
  password: string;
  role?: UserRole;
}

export interface UpdateUserDto {
  email?: string;
  name?: string;
  role?: UserRole;
  isActive?: boolean;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface AuthToken {
  token: string;
  userId: string;
  expiresAt: Date;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface TaskFilter {
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  projectId?: string;
  tags?: string[];
  dueBefore?: Date;
  dueAfter?: Date;
}

export interface ProjectStats {
  totalTasks: number;
  tasksByStatus: Record<TaskStatus, number>;
  tasksByPriority: Record<TaskPriority, number>;
  memberCount: number;
  completionRate: number;
}

export interface WebhookPayload {
  event: string;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export interface AppConfig {
  port: number;
  host: string;
  jwtSecret: string;
  jwtExpiresIn: number;
  rateLimit: RateLimitConfig;
  logLevel: "debug" | "info" | "warn" | "error";
  webhookUrl: string | null;
  smtpHost: string | null;
  smtpPort: number;
}

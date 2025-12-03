import type {
  Task,
  TaskStatus,
  CreateTaskDto,
  UpdateTaskDto,
  TaskFilter,
  PaginatedResult,
  PaginationParams,
} from "../types.js";
import {
  createTask,
  applyTaskUpdate,
  isValidTransition,
  sortByPriority,
} from "../models/task.js";
import { NotFoundError, InvalidTransitionError, ValidationError } from "../errors.js";

/**
 * In-memory task storage.
 */
const tasks: Map<string, Task> = new Map();

/**
 * Clear all tasks (useful in tests).
 */
export function clearTasks(): void {
  tasks.clear();
}

/**
 * Get the total number of tasks.
 */
export function getTaskCount(): number {
  return tasks.size;
}

/**
 * Create a new task.
 */
export async function createNewTask(dto: CreateTaskDto): Promise<Task> {
  const task = createTask(dto);
  tasks.set(task.id, task);
  return task;
}

/**
 * Get a task by ID.
 */
export async function getTaskById(id: string): Promise<Task> {
  const task = tasks.get(id);
  if (!task) {
    throw new NotFoundError("Task", id);
  }
  return task;
}

/**
 * Update a task by ID.
 */
export async function updateTask(
  id: string,
  dto: UpdateTaskDto,
): Promise<Task> {
  const existing = await getTaskById(id);

  // Validate status transition if status is being changed
  if (dto.status !== undefined && dto.status !== existing.status) {
    validateStatusTransition(existing.status, dto.status);
  }

  const updated = applyTaskUpdate(existing, dto);
  tasks.set(id, updated);
  return updated;
}

/**
 * Delete a task by ID.
 */
export async function deleteTask(id: string): Promise<void> {
  if (!tasks.has(id)) {
    throw new NotFoundError("Task", id);
  }
  tasks.delete(id);
}

/**
 * Assign a task to a user.
 */
export async function assignTask(
  taskId: string,
  assigneeId: string | null,
): Promise<Task> {
  const task = await getTaskById(taskId);
  const updated: Task = {
    ...task,
    assigneeId,
    updatedAt: new Date(),
  };
  tasks.set(taskId, updated);
  return updated;
}

/**
 * Transition a task to a new status.
 *
 * BUG: This function does NOT properly validate transitions.
 * It skips validation when the task is being moved to "done",
 * allowing tasks to go directly from "todo" to "done" or from
 * "in-progress" to "done" without passing through "review".
 */
export async function transitionTask(
  taskId: string,
  newStatus: TaskStatus,
): Promise<Task> {
  const task = await getTaskById(taskId);

  // BUG: Should validate ALL transitions, but this condition
  // allows skipping "review" when moving to "done"
  if (newStatus !== "done") {
    validateStatusTransition(task.status, newStatus);
  }

  const updated: Task = {
    ...task,
    status: newStatus,
    updatedAt: new Date(),
    completedAt: newStatus === "done" ? new Date() : task.completedAt,
  };

  tasks.set(taskId, updated);
  return updated;
}

/**
 * List tasks with filtering and pagination.
 */
export async function listTasks(
  filter: TaskFilter = {},
  pagination: PaginationParams = { page: 1, pageSize: 20 },
): Promise<PaginatedResult<Task>> {
  let filtered = Array.from(tasks.values());

  if (filter.status) {
    filtered = filtered.filter((t) => t.status === filter.status);
  }
  if (filter.priority) {
    filtered = filtered.filter((t) => t.priority === filter.priority);
  }
  if (filter.assigneeId) {
    filtered = filtered.filter((t) => t.assigneeId === filter.assigneeId);
  }
  if (filter.projectId) {
    filtered = filtered.filter((t) => t.projectId === filter.projectId);
  }
  if (filter.tags && filter.tags.length > 0) {
    filtered = filtered.filter((t) =>
      filter.tags!.some((tag) => t.tags.includes(tag)),
    );
  }
  if (filter.dueBefore) {
    const before = filter.dueBefore;
    filtered = filtered.filter(
      (t) => t.dueDate !== null && t.dueDate <= before,
    );
  }
  if (filter.dueAfter) {
    const after = filter.dueAfter;
    filtered = filtered.filter(
      (t) => t.dueDate !== null && t.dueDate >= after,
    );
  }

  // Sort by priority
  const sorted = sortByPriority(filtered);

  const total = sorted.length;
  const totalPages = Math.ceil(total / pagination.pageSize);
  const start = (pagination.page - 1) * pagination.pageSize;
  const items = sorted.slice(start, start + pagination.pageSize);

  return {
    items,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages,
  };
}

/**
 * Get all tasks for a project.
 */
export async function getTasksByProject(projectId: string): Promise<Task[]> {
  return Array.from(tasks.values()).filter((t) => t.projectId === projectId);
}

/**
 * Get all tasks assigned to a user.
 */
export async function getTasksByAssignee(
  assigneeId: string,
): Promise<Task[]> {
  return Array.from(tasks.values()).filter(
    (t) => t.assigneeId === assigneeId,
  );
}

/**
 * Bulk update task status.
 */
export async function bulkUpdateStatus(
  taskIds: string[],
  newStatus: TaskStatus,
): Promise<{ updated: string[]; failed: Array<{ id: string; error: string }> }> {
  const updated: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const id of taskIds) {
    try {
      await transitionTask(id, newStatus);
      updated.push(id);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error";
      failed.push({ id, error: message });
    }
  }

  return { updated, failed };
}

/**
 * Add tags to a task.
 */
export async function addTags(
  taskId: string,
  newTags: string[],
): Promise<Task> {
  const task = await getTaskById(taskId);
  const mergedTags = [...new Set([...task.tags, ...newTags])];

  if (mergedTags.length > 20) {
    throw new ValidationError("A task can have at most 20 tags");
  }

  const updated: Task = {
    ...task,
    tags: mergedTags,
    updatedAt: new Date(),
  };
  tasks.set(taskId, updated);
  return updated;
}

/**
 * Remove tags from a task.
 */
export async function removeTags(
  taskId: string,
  tagsToRemove: string[],
): Promise<Task> {
  const task = await getTaskById(taskId);
  const removeSet = new Set(tagsToRemove);
  const updated: Task = {
    ...task,
    tags: task.tags.filter((t) => !removeSet.has(t)),
    updatedAt: new Date(),
  };
  tasks.set(taskId, updated);
  return updated;
}

/**
 * Get overdue tasks (tasks with a due date in the past that are not done).
 */
export async function getOverdueTasks(
  now: Date = new Date(),
): Promise<Task[]> {
  return Array.from(tasks.values()).filter(
    (t) =>
      t.dueDate !== null &&
      t.dueDate < now &&
      t.status !== "done",
  );
}

// --- Internal helpers ---

function validateStatusTransition(
  from: TaskStatus,
  to: TaskStatus,
): void {
  if (!isValidTransition(from, to)) {
    throw new InvalidTransitionError(from, to);
  }
}

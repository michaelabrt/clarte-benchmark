import type {
  Task,
  TaskStatus,
  TaskPriority,
  CreateTaskDto,
  UpdateTaskDto,
} from "../types.js";

let taskIdCounter = 0;

function generateTaskId(): string {
  taskIdCounter++;
  return `task-${taskIdCounter.toString().padStart(6, "0")}`;
}

/**
 * Reset the ID counter (useful in tests).
 */
export function resetTaskIdCounter(): void {
  taskIdCounter = 0;
}

/**
 * Create a new Task from a DTO.
 */
export function createTask(dto: CreateTaskDto): Task {
  const now = new Date();
  return {
    id: generateTaskId(),
    title: dto.title,
    description: dto.description,
    status: "todo",
    priority: dto.priority,
    assigneeId: dto.assigneeId ?? null,
    projectId: dto.projectId,
    tags: dto.tags ?? [],
    createdAt: now,
    updatedAt: now,
    dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
    estimatedHours: dto.estimatedHours ?? null,
    completedAt: null,
  };
}

/**
 * Apply an update DTO to an existing task, returning a new Task object.
 */
export function applyTaskUpdate(task: Task, dto: UpdateTaskDto): Task {
  const updated: Task = { ...task, updatedAt: new Date() };

  if (dto.title !== undefined) updated.title = dto.title;
  if (dto.description !== undefined) updated.description = dto.description;
  if (dto.priority !== undefined) updated.priority = dto.priority;
  if (dto.status !== undefined) {
    updated.status = dto.status;
    if (dto.status === "done") {
      updated.completedAt = new Date();
    }
  }
  if (dto.assigneeId !== undefined) updated.assigneeId = dto.assigneeId;
  if (dto.tags !== undefined) updated.tags = [...dto.tags];
  if (dto.dueDate !== undefined) {
    updated.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;
  }
  if (dto.estimatedHours !== undefined) {
    updated.estimatedHours = dto.estimatedHours;
  }

  return updated;
}

/**
 * Valid status transitions map.
 * Each status maps to the set of statuses it can transition to.
 */
export const VALID_TRANSITIONS: Record<TaskStatus, Set<TaskStatus>> = {
  todo: new Set(["in-progress"]),
  "in-progress": new Set(["review", "todo"]),
  review: new Set(["done", "in-progress"]),
  done: new Set(["todo"]),
};

/**
 * Check whether a status transition is valid.
 */
export function isValidTransition(
  from: TaskStatus,
  to: TaskStatus,
): boolean {
  if (from === to) return true;
  const allowed = VALID_TRANSITIONS[from];
  return allowed.has(to);
}

/**
 * Serialize a task for API responses.
 */
export function serializeTask(task: Task): Record<string, unknown> {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId,
    projectId: task.projectId,
    tags: task.tags,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    dueDate: task.dueDate?.toISOString() ?? null,
    estimatedHours: task.estimatedHours,
    completedAt: task.completedAt?.toISOString() ?? null,
  };
}

/**
 * Sort tasks by priority (critical first) and then by creation date.
 */
export function sortByPriority(tasks: Task[]): Task[] {
  const priorityOrder: Record<TaskPriority, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };

  return [...tasks].sort((a, b) => {
    const pa = priorityOrder[a.priority];
    const pb = priorityOrder[b.priority];
    if (pa !== pb) return pa - pb;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
}

/**
 * Filter tasks by the given status.
 */
export function filterByStatus(tasks: Task[], status: TaskStatus): Task[] {
  return tasks.filter((t) => t.status === status);
}

/**
 * Calculate the completion percentage of a set of tasks.
 */
export function completionPercentage(tasks: Task[]): number {
  if (tasks.length === 0) return 0;
  const done = tasks.filter((t) => t.status === "done").length;
  return Math.round((done / tasks.length) * 100);
}

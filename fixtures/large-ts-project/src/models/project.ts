import type {
  Project,
  CreateProjectDto,
  UpdateProjectDto,
  ProjectStats,
  Task,
  TaskStatus,
  TaskPriority,
} from "../types.js";
import { generateSlug } from "../utils/slug.js";

let projectIdCounter = 0;

function generateProjectId(): string {
  projectIdCounter++;
  return `proj-${projectIdCounter.toString().padStart(6, "0")}`;
}

/**
 * Reset the ID counter (useful in tests).
 */
export function resetProjectIdCounter(): void {
  projectIdCounter = 0;
}

/**
 * Create a new Project from a DTO.
 */
export function createProject(dto: CreateProjectDto): Project {
  const now = new Date();
  return {
    id: generateProjectId(),
    name: dto.name,
    slug: generateSlug(dto.name),
    description: dto.description,
    ownerId: dto.ownerId,
    memberIds: [dto.ownerId],
    createdAt: now,
    updatedAt: now,
    isArchived: false,
  };
}

/**
 * Apply an update DTO to an existing project.
 */
export function applyProjectUpdate(
  project: Project,
  dto: UpdateProjectDto,
): Project {
  const updated: Project = { ...project, updatedAt: new Date() };

  if (dto.name !== undefined) {
    updated.name = dto.name;
    updated.slug = generateSlug(dto.name);
  }
  if (dto.description !== undefined) updated.description = dto.description;
  if (dto.isArchived !== undefined) updated.isArchived = dto.isArchived;

  return updated;
}

/**
 * Add a member to a project. Returns a new project object.
 */
export function addMember(project: Project, userId: string): Project {
  if (project.memberIds.includes(userId)) {
    return project;
  }
  return {
    ...project,
    memberIds: [...project.memberIds, userId],
    updatedAt: new Date(),
  };
}

/**
 * Remove a member from a project. Cannot remove the owner.
 * Returns a new project object.
 */
export function removeMember(
  project: Project,
  userId: string,
): Project | null {
  if (userId === project.ownerId) {
    return null; // Cannot remove the owner
  }
  return {
    ...project,
    memberIds: project.memberIds.filter((id) => id !== userId),
    updatedAt: new Date(),
  };
}

/**
 * Check if a user is a member of a project.
 */
export function isMember(project: Project, userId: string): boolean {
  return project.memberIds.includes(userId);
}

/**
 * Compute statistics for a project given its tasks.
 */
export function computeProjectStats(
  project: Project,
  tasks: Task[],
): ProjectStats {
  const tasksByStatus: Record<TaskStatus, number> = {
    todo: 0,
    "in-progress": 0,
    review: 0,
    done: 0,
  };

  const tasksByPriority: Record<TaskPriority, number> = {
    low: 0,
    medium: 0,
    high: 0,
    critical: 0,
  };

  for (const task of tasks) {
    tasksByStatus[task.status]++;
    tasksByPriority[task.priority]++;
  }

  const totalTasks = tasks.length;
  const doneTasks = tasksByStatus["done"];
  const completionRate = totalTasks > 0 ? doneTasks / totalTasks : 0;

  return {
    totalTasks,
    tasksByStatus,
    tasksByPriority,
    memberCount: project.memberIds.length,
    completionRate: Math.round(completionRate * 100) / 100,
  };
}

/**
 * Serialize a project for API responses.
 */
export function serializeProject(project: Project): Record<string, unknown> {
  return {
    id: project.id,
    name: project.name,
    slug: project.slug,
    description: project.description,
    ownerId: project.ownerId,
    memberIds: project.memberIds,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    isArchived: project.isArchived,
  };
}

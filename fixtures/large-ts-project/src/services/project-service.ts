import type {
  Project,
  CreateProjectDto,
  UpdateProjectDto,
  PaginatedResult,
  PaginationParams,
  ProjectStats,
} from "../types.js";
import {
  createProject,
  applyProjectUpdate,
  addMember,
  removeMember,
  isMember,
  computeProjectStats,
} from "../models/project.js";
import {
  NotFoundError,
  ConflictError,
  AuthorizationError,
  ValidationError,
} from "../errors.js";
import { getTasksByProject } from "./task-service.js";

/**
 * In-memory project storage.
 */
const projects: Map<string, Project> = new Map();

/**
 * Clear all projects (useful in tests).
 */
export function clearProjects(): void {
  projects.clear();
}

/**
 * Get the total number of projects.
 */
export function getProjectCount(): number {
  return projects.size;
}

/**
 * Create a new project.
 */
export async function createNewProject(
  dto: CreateProjectDto,
): Promise<Project> {
  // Check for duplicate names
  for (const existing of projects.values()) {
    if (existing.name.toLowerCase() === dto.name.toLowerCase()) {
      throw new ConflictError(
        `A project with name '${dto.name}' already exists`,
      );
    }
  }

  const project = createProject(dto);
  projects.set(project.id, project);
  return project;
}

/**
 * Get a project by ID.
 */
export async function getProjectById(id: string): Promise<Project> {
  const project = projects.get(id);
  if (!project) {
    throw new NotFoundError("Project", id);
  }
  return project;
}

/**
 * Get a project by slug.
 */
export async function getProjectBySlug(
  slug: string,
): Promise<Project | null> {
  for (const project of projects.values()) {
    if (project.slug === slug) return project;
  }
  return null;
}

/**
 * Update a project by ID.
 */
export async function updateProject(
  id: string,
  dto: UpdateProjectDto,
  requesterId: string,
): Promise<Project> {
  const existing = await getProjectById(id);

  // Only the owner can update the project
  if (existing.ownerId !== requesterId) {
    throw new AuthorizationError(
      "Only the project owner can update project settings",
    );
  }

  // Check for duplicate names if changing name
  if (dto.name !== undefined) {
    for (const other of projects.values()) {
      if (
        other.id !== id &&
        other.name.toLowerCase() === dto.name.toLowerCase()
      ) {
        throw new ConflictError(
          `A project with name '${dto.name}' already exists`,
        );
      }
    }
  }

  const updated = applyProjectUpdate(existing, dto);
  projects.set(id, updated);
  return updated;
}

/**
 * Delete a project by ID.
 */
export async function deleteProject(
  id: string,
  requesterId: string,
): Promise<void> {
  const project = await getProjectById(id);

  if (project.ownerId !== requesterId) {
    throw new AuthorizationError(
      "Only the project owner can delete a project",
    );
  }

  projects.delete(id);
}

/**
 * Add a member to a project.
 */
export async function addProjectMember(
  projectId: string,
  userId: string,
  requesterId: string,
): Promise<Project> {
  const project = await getProjectById(projectId);

  if (project.ownerId !== requesterId) {
    throw new AuthorizationError(
      "Only the project owner can add members",
    );
  }

  if (isMember(project, userId)) {
    throw new ConflictError("User is already a member of this project");
  }

  const updated = addMember(project, userId);
  projects.set(projectId, updated);
  return updated;
}

/**
 * Remove a member from a project.
 */
export async function removeProjectMember(
  projectId: string,
  userId: string,
  requesterId: string,
): Promise<Project> {
  const project = await getProjectById(projectId);

  if (project.ownerId !== requesterId) {
    throw new AuthorizationError(
      "Only the project owner can remove members",
    );
  }

  const updated = removeMember(project, userId);
  if (updated === null) {
    throw new ValidationError("Cannot remove the project owner");
  }

  projects.set(projectId, updated);
  return updated;
}

/**
 * List projects with pagination, optionally filtered by membership.
 */
export async function listProjects(
  pagination: PaginationParams = { page: 1, pageSize: 20 },
  memberId?: string,
): Promise<PaginatedResult<Project>> {
  let filtered = Array.from(projects.values());

  if (memberId) {
    filtered = filtered.filter((p) => isMember(p, memberId));
  }

  // Exclude archived projects by default
  filtered = filtered.filter((p) => !p.isArchived);

  // Sort by creation date (newest first)
  filtered.sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );

  const total = filtered.length;
  const totalPages = Math.ceil(total / pagination.pageSize);
  const start = (pagination.page - 1) * pagination.pageSize;
  const items = filtered.slice(start, start + pagination.pageSize);

  return {
    items,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages,
  };
}

/**
 * Get statistics for a project.
 */
export async function getProjectStats(
  projectId: string,
): Promise<ProjectStats> {
  const project = await getProjectById(projectId);
  const tasks = await getTasksByProject(projectId);
  return computeProjectStats(project, tasks);
}

/**
 * Archive a project.
 */
export async function archiveProject(
  id: string,
  requesterId: string,
): Promise<Project> {
  return updateProject(id, { isArchived: true }, requesterId);
}

/**
 * Transfer project ownership.
 */
export async function transferOwnership(
  projectId: string,
  newOwnerId: string,
  requesterId: string,
): Promise<Project> {
  const project = await getProjectById(projectId);

  if (project.ownerId !== requesterId) {
    throw new AuthorizationError(
      "Only the current owner can transfer ownership",
    );
  }

  if (!isMember(project, newOwnerId)) {
    throw new ValidationError(
      "New owner must be a member of the project",
    );
  }

  const updated: Project = {
    ...project,
    ownerId: newOwnerId,
    updatedAt: new Date(),
  };
  projects.set(projectId, updated);
  return updated;
}

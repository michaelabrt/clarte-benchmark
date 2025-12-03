/**
 * Request handlers for the task management API.
 */

import type { RequestContext, ResponseContext } from "./router.js";
import { jsonResponse, noContentResponse } from "./router.js";
import {
  validateCreateTask,
  validateUpdateTask,
  validateCreateProject,
  validateUpdateProject,
  validateCreateUser,
  validatePagination,
  validateTaskFilter,
} from "../utils/validators.js";
import * as taskService from "../services/task-service.js";
import * as projectService from "../services/project-service.js";
import * as userService from "../services/user-service.js";
import { serializeTask } from "../models/task.js";
import { serializeProject } from "../models/project.js";
import { serializeUser } from "../models/user.js";

// --- Task handlers ---

export async function listTasksHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const pagination = validatePagination({
    page: parseInt(req.query["page"] ?? "1", 10),
    pageSize: parseInt(req.query["pageSize"] ?? "20", 10),
  });

  const filter = validateTaskFilter({
    status: req.query["status"],
    priority: req.query["priority"],
    assigneeId: req.query["assigneeId"],
    projectId: req.query["projectId"],
  });

  const result = await taskService.listTasks(filter, pagination);

  return jsonResponse({
    items: result.items.map(serializeTask),
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    totalPages: result.totalPages,
  });
}

export async function getTaskHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  const task = await taskService.getTaskById(id);
  return jsonResponse(serializeTask(task));
}

export async function createTaskHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const dto = validateCreateTask(req.body);
  const task = await taskService.createNewTask(dto);
  return jsonResponse(serializeTask(task), 201);
}

export async function updateTaskHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  const dto = validateUpdateTask(req.body);
  const task = await taskService.updateTask(id, dto);
  return jsonResponse(serializeTask(task));
}

export async function deleteTaskHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  await taskService.deleteTask(id);
  return noContentResponse();
}

export async function assignTaskHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  const body = req.body as { assigneeId: string | null };
  const task = await taskService.assignTask(id, body.assigneeId);
  return jsonResponse(serializeTask(task));
}

export async function transitionTaskHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  const body = req.body as { status: string };
  const task = await taskService.transitionTask(
    id,
    body.status as "todo" | "in-progress" | "review" | "done",
  );
  return jsonResponse(serializeTask(task));
}

// --- Project handlers ---

export async function listProjectsHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const pagination = validatePagination({
    page: parseInt(req.query["page"] ?? "1", 10),
    pageSize: parseInt(req.query["pageSize"] ?? "20", 10),
  });

  const memberId = req.query["memberId"];
  const result = await projectService.listProjects(pagination, memberId);

  return jsonResponse({
    items: result.items.map(serializeProject),
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    totalPages: result.totalPages,
  });
}

export async function getProjectHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  const project = await projectService.getProjectById(id);
  return jsonResponse(serializeProject(project));
}

export async function createProjectHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const dto = validateCreateProject(req.body);
  const project = await projectService.createNewProject(dto);
  return jsonResponse(serializeProject(project), 201);
}

export async function updateProjectHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  const dto = validateUpdateProject(req.body);
  // For simplicity, use "system" as the requester in handlers
  const project = await projectService.updateProject(id, dto, "system");
  return jsonResponse(serializeProject(project));
}

export async function deleteProjectHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  await projectService.deleteProject(id, "system");
  return noContentResponse();
}

export async function getProjectStatsHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  const stats = await projectService.getProjectStats(id);
  return jsonResponse(stats);
}

// --- User handlers ---

export async function listUsersHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const pagination = validatePagination({
    page: parseInt(req.query["page"] ?? "1", 10),
    pageSize: parseInt(req.query["pageSize"] ?? "20", 10),
  });

  const result = await userService.listUsers(pagination);

  return jsonResponse({
    items: result.items.map(serializeUser),
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    totalPages: result.totalPages,
  });
}

export async function getUserHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const id = req.params["id"]!;
  const user = await userService.getUserById(id);
  return jsonResponse(serializeUser(user));
}

export async function registerUserHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const dto = validateCreateUser(req.body);
  const user = await userService.registerUser(dto);
  return jsonResponse(serializeUser(user), 201);
}

export async function loginHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const body = req.body as { email: string; password: string };
  const token = await userService.login({
    email: body.email,
    password: body.password,
  });
  return jsonResponse({
    token: token.token,
    expiresAt: token.expiresAt.toISOString(),
  });
}

export async function logoutHandler(
  req: RequestContext,
): Promise<ResponseContext> {
  const authHeader = req.headers["authorization"];
  if (authHeader) {
    const token = authHeader.replace("Bearer ", "");
    await userService.logout(token);
  }
  return noContentResponse();
}

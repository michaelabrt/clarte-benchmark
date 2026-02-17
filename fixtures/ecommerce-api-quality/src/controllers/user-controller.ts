import type { CreateUserInput, UpdateUserInput } from "../types/user.js";
import type { ID, ApiResponse } from "../types/common.js";
import { userService } from "../services/user-service.js";
import { validateCreateUser } from "../middleware/validation.js";
import { handleError } from "../middleware/error-handler.js";
import { successResponse, errorResponse } from "../utils/response.js";

export async function createUser(input: CreateUserInput): Promise<ApiResponse<unknown>> {
  try {
    const validation = validateCreateUser(input);
    if (!validation.valid) return errorResponse(validation.errors.join(", "));
    const user = await userService.createUser(input);
    return successResponse(user);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function getUser(id: ID): Promise<ApiResponse<unknown>> {
  try {
    const user = await userService.getUserById(id);
    return successResponse(user);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function updateUser(id: ID, input: UpdateUserInput): Promise<ApiResponse<unknown>> {
  try {
    const user = await userService.updateUser(id, input);
    return successResponse(user);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function listUsers(): Promise<ApiResponse<unknown>> {
  try {
    const users = await userService.listUsers();
    return successResponse(users);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function deactivateUser(id: ID): Promise<ApiResponse<unknown>> {
  try {
    const user = await userService.deactivateUser(id);
    return successResponse(user);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}
// updated: 2026-01-20T09:00:00

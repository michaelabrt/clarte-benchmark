import type { ApiClient } from "../client.js";
import type {
  User,
  CreateUserInput,
  UpdateUserInput,
  ApiResponse,
  PaginatedResponse,
} from "../types.js";
import { createUserSchema, updateUserSchema } from "../utils/validators.js";
import { ValidationError } from "../errors.js";

export class UsersResource {
  constructor(private readonly client: ApiClient) {}

  async list(page = 1, pageSize = 20): Promise<PaginatedResponse<User>> {
    return this.client.paginate<User>("/users", { page, pageSize });
  }

  async get(id: string): Promise<ApiResponse<User>> {
    return this.client.get<User>(`/users/${id}`);
  }

  async create(input: CreateUserInput): Promise<ApiResponse<User>> {
    const result = createUserSchema.safeParse(input);
    if (!result.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const field = issue.path.join(".");
        if (!fieldErrors[field]) fieldErrors[field] = [];
        fieldErrors[field]!.push(issue.message);
      }
      throw new ValidationError("Invalid user input", fieldErrors);
    }
    return this.client.post<User>("/users", result.data);
  }

  async update(id: string, input: UpdateUserInput): Promise<ApiResponse<User>> {
    const result = updateUserSchema.safeParse(input);
    if (!result.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const field = issue.path.join(".");
        if (!fieldErrors[field]) fieldErrors[field] = [];
        fieldErrors[field]!.push(issue.message);
      }
      throw new ValidationError("Invalid user update", fieldErrors);
    }
    return this.client.patch<User>(`/users/${id}`, result.data);
  }

  async delete(id: string): Promise<ApiResponse<void>> {
    return this.client.delete<void>(`/users/${id}`);
  }
}

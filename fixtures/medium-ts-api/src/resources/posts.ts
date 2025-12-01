import type { ApiClient } from "../client.js";
import type {
  Post,
  CreatePostInput,
  UpdatePostInput,
  ApiResponse,
  PaginatedResponse,
} from "../types.js";
import { createPostSchema } from "../utils/validators.js";
import { ValidationError } from "../errors.js";

export class PostsResource {
  constructor(private readonly client: ApiClient) {}

  async list(page = 1, pageSize = 20): Promise<PaginatedResponse<Post>> {
    return this.client.paginate<Post>("/posts", { page, pageSize });
  }

  async get(id: string): Promise<ApiResponse<Post>> {
    return this.client.get<Post>(`/posts/${id}`);
  }

  async create(input: CreatePostInput): Promise<ApiResponse<Post>> {
    const result = createPostSchema.safeParse(input);
    if (!result.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const field = issue.path.join(".");
        if (!fieldErrors[field]) fieldErrors[field] = [];
        fieldErrors[field]!.push(issue.message);
      }
      throw new ValidationError("Invalid post input", fieldErrors);
    }
    return this.client.post<Post>("/posts", result.data);
  }

  async update(id: string, input: UpdatePostInput): Promise<ApiResponse<Post>> {
    return this.client.patch<Post>(`/posts/${id}`, input);
  }

  async delete(id: string): Promise<ApiResponse<void>> {
    return this.client.delete<void>(`/posts/${id}`);
  }

  async listByAuthor(authorId: string, page = 1, pageSize = 20): Promise<PaginatedResponse<Post>> {
    return this.client.paginate<Post>("/posts", { authorId, page, pageSize });
  }
}

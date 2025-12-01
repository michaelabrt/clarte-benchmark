import type { ApiClient } from "../client.js";
import type {
  Comment,
  CreateCommentInput,
  ApiResponse,
  PaginatedResponse,
} from "../types.js";
import { createCommentSchema } from "../utils/validators.js";
import { ValidationError } from "../errors.js";

export class CommentsResource {
  constructor(private readonly client: ApiClient) {}

  async listForPost(postId: string, page = 1, pageSize = 20): Promise<PaginatedResponse<Comment>> {
    return this.client.paginate<Comment>(`/posts/${postId}/comments`, { page, pageSize });
  }

  async create(input: CreateCommentInput): Promise<ApiResponse<Comment>> {
    const result = createCommentSchema.safeParse(input);
    if (!result.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const field = issue.path.join(".");
        if (!fieldErrors[field]) fieldErrors[field] = [];
        fieldErrors[field]!.push(issue.message);
      }
      throw new ValidationError("Invalid comment input", fieldErrors);
    }
    return this.client.post<Comment>(`/posts/${input.postId}/comments`, result.data);
  }

  async delete(postId: string, commentId: string): Promise<ApiResponse<void>> {
    return this.client.delete<void>(`/posts/${postId}/comments/${commentId}`);
  }
}

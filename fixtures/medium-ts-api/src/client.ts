import type {
  ClientConfig,
  RequestConfig,
  ApiResponse,
  PaginatedResponse,
} from "./types.js";
import { createConfig } from "./config.js";
import { buildUrl } from "./utils/url.js";
import { withRetry } from "./utils/retry.js";
import { RateLimiter } from "./utils/rate-limiter.js";
import { ApiRequestError, RateLimitError } from "./errors.js";
import { bearerAuth, type Middleware } from "./middleware/auth.js";
import { RequestLogger } from "./middleware/logging.js";

export class ApiClient {
  private readonly config: Required<ClientConfig>;
  private readonly rateLimiter: RateLimiter;
  private readonly middlewares: Middleware[] = [];
  readonly logger: RequestLogger;

  constructor(config?: Partial<ClientConfig>) {
    this.config = createConfig(config);
    this.rateLimiter = new RateLimiter(this.config.rateLimitPerSecond);
    this.logger = new RequestLogger();

    if (this.config.apiKey) {
      this.middlewares.push(bearerAuth(this.config.apiKey));
    }
  }

  use(middleware: Middleware): this {
    this.middlewares.push(middleware);
    return this;
  }

  async request<T>(config: RequestConfig): Promise<ApiResponse<T>> {
    let processedConfig = config;
    for (const mw of this.middlewares) {
      processedConfig = mw(processedConfig);
    }

    await this.rateLimiter.acquire();
    this.logger.logRequest(processedConfig);

    const start = Date.now();

    const response = await withRetry(
      () => this.executeRequest<T>(processedConfig),
      {
        maxRetries: this.config.maxRetries,
        baseDelay: this.config.retryDelay,
      },
    );

    this.logger.logResponse(processedConfig, response, Date.now() - start);
    return response;
  }

  async get<T>(path: string, query?: Record<string, string | number | boolean>): Promise<ApiResponse<T>> {
    return this.request<T>({ method: "GET", path, query });
  }

  async post<T>(path: string, body: unknown): Promise<ApiResponse<T>> {
    return this.request<T>({ method: "POST", path, body });
  }

  async put<T>(path: string, body: unknown): Promise<ApiResponse<T>> {
    return this.request<T>({ method: "PUT", path, body });
  }

  async patch<T>(path: string, body: unknown): Promise<ApiResponse<T>> {
    return this.request<T>({ method: "PATCH", path, body });
  }

  async delete<T>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>({ method: "DELETE", path });
  }

  async paginate<T>(
    path: string,
    query?: Record<string, string | number | boolean>,
  ): Promise<PaginatedResponse<T>> {
    const response = await this.get<PaginatedResponse<T>>(path, query);
    return response.data;
  }

  private async executeRequest<T>(config: RequestConfig): Promise<ApiResponse<T>> {
    const url = buildUrl(this.config.baseUrl, config.path, config.query);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        method: config.method,
        headers,
        body: config.body ? JSON.stringify(config.body) : undefined,
        signal: controller.signal,
      });

      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      if (!response.ok) {
        if (response.status === 429) {
          const retryAfter = parseInt(responseHeaders["retry-after"] ?? "1", 10);
          throw new RateLimitError(retryAfter * 1000);
        }

        let errorBody: Record<string, unknown> = {};
        try {
          errorBody = (await response.json()) as Record<string, unknown>;
        } catch {
          // ignore JSON parse errors
        }

        throw new ApiRequestError(
          (errorBody["message"] as string) ?? response.statusText,
          response.status,
          (errorBody["code"] as string) ?? "UNKNOWN_ERROR",
          errorBody,
        );
      }

      const data = (await response.json()) as T;

      return {
        data,
        status: response.status,
        headers: responseHeaders,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

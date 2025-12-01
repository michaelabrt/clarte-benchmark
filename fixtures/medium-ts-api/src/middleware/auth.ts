import type { RequestConfig } from "../types.js";
import { AuthenticationError } from "../errors.js";

export type Middleware = (config: RequestConfig) => RequestConfig;

export function bearerAuth(apiKey: string): Middleware {
  return (config: RequestConfig): RequestConfig => {
    if (!apiKey) {
      throw new AuthenticationError("API key is required");
    }

    return {
      ...config,
      headers: {
        ...config.headers,
        Authorization: `Bearer ${apiKey}`,
      },
    };
  };
}

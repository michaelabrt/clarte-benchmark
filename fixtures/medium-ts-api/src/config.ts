import type { ClientConfig } from "./types.js";

const DEFAULT_CONFIG: Required<ClientConfig> = {
  baseUrl: "https://api.example.com",
  apiKey: "",
  timeout: 30_000,
  maxRetries: 3,
  retryDelay: 1000,
  rateLimitPerSecond: 10,
};

export function createConfig(overrides: Partial<ClientConfig> = {}): Required<ClientConfig> {
  return {
    baseUrl: overrides.baseUrl ?? process.env["API_BASE_URL"] ?? DEFAULT_CONFIG.baseUrl,
    apiKey: overrides.apiKey ?? process.env["API_KEY"] ?? DEFAULT_CONFIG.apiKey,
    timeout: overrides.timeout ?? DEFAULT_CONFIG.timeout,
    maxRetries: overrides.maxRetries ?? DEFAULT_CONFIG.maxRetries,
    retryDelay: overrides.retryDelay ?? DEFAULT_CONFIG.retryDelay,
    rateLimitPerSecond: overrides.rateLimitPerSecond ?? DEFAULT_CONFIG.rateLimitPerSecond,
  };
}

import { describe, it, expect, vi, beforeEach } from "vitest";
import { ApiClient } from "../client.js";

describe("ApiClient", () => {
  it("creates with default config", () => {
    const client = new ApiClient();
    expect(client).toBeDefined();
    expect(client.logger).toBeDefined();
  });

  it("creates with custom config", () => {
    const client = new ApiClient({
      baseUrl: "https://custom.api.com",
      apiKey: "test-key",
      timeout: 5000,
    });
    expect(client).toBeDefined();
  });

  it("supports middleware chaining", () => {
    const client = new ApiClient();
    const result = client.use((config) => ({
      ...config,
      headers: { ...config.headers, "X-Custom": "value" },
    }));
    expect(result).toBe(client);
  });
});

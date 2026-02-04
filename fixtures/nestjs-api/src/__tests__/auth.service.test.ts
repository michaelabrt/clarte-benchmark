import { describe, it, expect, beforeEach } from "vitest";
import { AuthService } from "../auth/auth.service";

describe("AuthService", () => {
  let service: AuthService;

  beforeEach(() => {
    service = new AuthService();
  });

  it("validates a correct Bearer token", () => {
    expect(service.validateUser("Bearer abc123")).toBe(true);
  });

  it("rejects a token without Bearer prefix", () => {
    expect(service.validateUser("invalid-token")).toBe(false);
  });

  it("rejects an empty string", () => {
    expect(service.validateUser("")).toBe(false);
  });

  it("generates a token with Bearer prefix", () => {
    const token = service.generateToken("user-123");
    expect(token).toMatch(/^Bearer /);
  });
});

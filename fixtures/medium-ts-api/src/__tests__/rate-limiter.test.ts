import { describe, it, expect } from "vitest";
import { RateLimiter } from "../utils/rate-limiter.js";

describe("RateLimiter", () => {
  it("allows requests within rate limit", async () => {
    const limiter = new RateLimiter(100);
    // Should be able to acquire immediately
    await limiter.acquire();
    expect(limiter.availableTokens).toBeGreaterThanOrEqual(0);
  });

  it("reports available tokens", () => {
    const limiter = new RateLimiter(10);
    expect(limiter.availableTokens).toBeCloseTo(10, 0);
  });

  it("decrements tokens on acquire", async () => {
    const limiter = new RateLimiter(10);
    const before = limiter.availableTokens;
    await limiter.acquire();
    const after = limiter.availableTokens;
    expect(after).toBeLessThan(before);
  });

  it("handles burst of requests", async () => {
    const limiter = new RateLimiter(5);
    // Should handle 5 requests without waiting
    for (let i = 0; i < 5; i++) {
      await limiter.acquire();
    }
    expect(limiter.availableTokens).toBeLessThanOrEqual(0.1);
  });
});

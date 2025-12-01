import { describe, it, expect, vi } from "vitest";
import { withRetry } from "../utils/retry.js";
import { ApiRequestError } from "../errors.js";

describe("withRetry", () => {
  it("returns immediately on success", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await withRetry(fn, { maxRetries: 3, baseDelay: 10 });
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries on retryable errors", async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new ApiRequestError("Server error", 500, "SERVER_ERROR"))
      .mockResolvedValue("ok");

    const result = await withRetry(fn, { maxRetries: 3, baseDelay: 10 });
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("throws non-retryable errors immediately", async () => {
    const fn = vi.fn()
      .mockRejectedValue(new ApiRequestError("Not found", 404, "NOT_FOUND"));

    await expect(
      withRetry(fn, { maxRetries: 3, baseDelay: 10 }),
    ).rejects.toThrow("Not found");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("throws after exhausting retries", async () => {
    const fn = vi.fn()
      .mockRejectedValue(new ApiRequestError("Server error", 500, "SERVER_ERROR"));

    await expect(
      withRetry(fn, { maxRetries: 2, baseDelay: 10 }),
    ).rejects.toThrow("Server error");
    expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
  });

  it("respects maxDelay", async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new ApiRequestError("Error", 500, "ERR"))
      .mockRejectedValueOnce(new ApiRequestError("Error", 500, "ERR"))
      .mockResolvedValue("ok");

    const start = Date.now();
    await withRetry(fn, { maxRetries: 3, baseDelay: 10, maxDelay: 50 });
    const elapsed = Date.now() - start;

    // Should not have waited more than a reasonable amount
    expect(elapsed).toBeLessThan(500);
  });
});

import { isRetryable } from "../errors.js";

export interface RetryOptions {
  maxRetries: number;
  baseDelay: number;
  maxDelay?: number;
}

/**
 * Retry a function with exponential backoff.
 * Retries on retryable errors up to maxRetries times.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const { maxRetries, baseDelay, maxDelay = 30_000 } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (!isRetryable(error) || attempt === maxRetries) {
        throw error;
      }

      // BUG: Off-by-one in exponent — first retry uses baseDelay * 2^1 instead of 2^0
      // This means the first retry waits longer than expected
      const delay = Math.min(baseDelay * Math.pow(2, attempt + 1), maxDelay);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

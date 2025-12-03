import type { RateLimitConfig } from "../types.js";
import { RateLimitError } from "../errors.js";

/**
 * Entry tracking requests from a single client.
 */
interface RateLimitEntry {
  /** Timestamps of requests within the current window */
  timestamps: number[];
  /** Start of the current window */
  windowStart: number;
}

/**
 * In-memory rate limiter using a sliding window approach.
 */
export class RateLimiter {
  private readonly config: RateLimitConfig;
  private readonly entries: Map<string, RateLimitEntry> = new Map();

  constructor(config: RateLimitConfig) {
    this.config = config;
  }

  /**
   * Check if a client has exceeded the rate limit.
   * If not exceeded, record the request. If exceeded, throw.
   */
  check(clientId: string, now: number = Date.now()): void {
    const entry = this.getOrCreateEntry(clientId, now);

    // Clean expired timestamps
    this.cleanExpired(entry, now);

    if (entry.timestamps.length >= this.config.maxRequests) {
      const oldestTimestamp = entry.timestamps[0];
      const retryAfterMs = oldestTimestamp
        ? oldestTimestamp + this.config.windowMs - now
        : this.config.windowMs;
      throw new RateLimitError(Math.max(0, retryAfterMs));
    }

    entry.timestamps.push(now);
  }

  /**
   * Get the number of remaining requests for a client.
   */
  remaining(clientId: string, now: number = Date.now()): number {
    const entry = this.entries.get(clientId);
    if (!entry) return this.config.maxRequests;

    this.cleanExpired(entry, now);
    return Math.max(0, this.config.maxRequests - entry.timestamps.length);
  }

  /**
   * Reset the rate limit for a specific client.
   */
  reset(clientId: string): void {
    this.entries.delete(clientId);
  }

  /**
   * Reset all rate limits.
   */
  resetAll(): void {
    this.entries.clear();
  }

  /**
   * Get the current configuration.
   */
  getConfig(): Readonly<RateLimitConfig> {
    return { ...this.config };
  }

  /**
   * Get the number of tracked clients.
   */
  get clientCount(): number {
    return this.entries.size;
  }

  /**
   * Prune entries for clients that have no requests in the current window.
   */
  prune(now: number = Date.now()): number {
    let pruned = 0;
    for (const [clientId, entry] of this.entries.entries()) {
      this.cleanExpired(entry, now);
      if (entry.timestamps.length === 0) {
        this.entries.delete(clientId);
        pruned++;
      }
    }
    return pruned;
  }

  // --- Internal ---

  private getOrCreateEntry(
    clientId: string,
    now: number,
  ): RateLimitEntry {
    let entry = this.entries.get(clientId);
    if (!entry) {
      entry = { timestamps: [], windowStart: now };
      this.entries.set(clientId, entry);
    }
    return entry;
  }

  private cleanExpired(entry: RateLimitEntry, now: number): void {
    const cutoff = now - this.config.windowMs;
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
  }
}

/**
 * Create a rate limiter with default configuration.
 */
export function createDefaultRateLimiter(): RateLimiter {
  return new RateLimiter({
    windowMs: 60_000,
    maxRequests: 100,
  });
}

/**
 * Create a strict rate limiter for authentication endpoints.
 */
export function createAuthRateLimiter(): RateLimiter {
  return new RateLimiter({
    windowMs: 900_000, // 15 minutes
    maxRequests: 5,
  });
}

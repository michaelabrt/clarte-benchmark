import { describe, it, expect } from "vitest";
import { estimateCost, estimateDryRunCost, SONNET_PRICING } from "../cost.js";
import type { TokenUsage, BenchmarkConfig } from "../types.js";

describe("estimateCost", () => {
  it("calculates cost from token usage", () => {
    const tokens: TokenUsage = {
      inputTokens: 1_000_000,
      outputTokens: 100_000,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    };

    const cost = estimateCost(tokens, SONNET_PRICING);

    // 1M input × $3/MTok = $3.00
    // 100K output × $15/MTok = $1.50
    expect(cost).toBeCloseTo(4.5, 2);
  });

  it("includes cache token costs", () => {
    const tokens: TokenUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 1_000_000,
      cacheReadTokens: 1_000_000,
    };

    const cost = estimateCost(tokens, SONNET_PRICING);

    // 1M cache-write × $3.75/MTok = $3.75
    // 1M cache-read × $0.30/MTok = $0.30
    expect(cost).toBeCloseTo(4.05, 2);
  });

  it("returns 0 for zero tokens", () => {
    const tokens: TokenUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    };

    expect(estimateCost(tokens, SONNET_PRICING)).toBe(0);
  });
});

describe("estimateDryRunCost", () => {
  const baseConfig: BenchmarkConfig = {
    model: "claude-sonnet-4-5-20250929",
    maxTokens: 4096,
    temperature: 0,
    maxTurns: 25,
    repetitions: 3,
    warmupReps: 0,
    seed: null,
    pricing: SONNET_PRICING,
    repoFilter: [],
    taskFilter: [],
    conditionFilter: ["with-context", "without-context"],
    promptStyleFilter: [],
    cacheCooldownMs: 0,
    dryRun: true,
    verbose: false,
    outputDir: "results",
    earlyStopMinPairs: 4,
    parallel: false,
  };

  it("estimates cost for given task count", () => {
    const estimate = estimateDryRunCost(4, baseConfig);

    expect(estimate.totalUsd).toBeGreaterThan(0);
    expect(estimate.perTaskUsd).toBeGreaterThan(0);
    expect(estimate.breakdown.taskCount).toBe(4);
    expect(estimate.breakdown.conditionCount).toBe(2);
    expect(estimate.breakdown.repetitions).toBe(3);
    expect(estimate.breakdown.totalSessions).toBe(24); // 4 × 2 × 3
  });

  it("scales with repetitions", () => {
    const est1 = estimateDryRunCost(1, { ...baseConfig, repetitions: 1 });
    const est3 = estimateDryRunCost(1, { ...baseConfig, repetitions: 3 });

    expect(est3.totalUsd).toBeCloseTo(est1.totalUsd * 3, 2);
  });
});

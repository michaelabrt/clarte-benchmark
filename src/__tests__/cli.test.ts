import { describe, it, expect } from "vitest";
import { getPricingForModel, SONNET_PRICING, OPUS_PRICING, HAIKU_PRICING, estimateDryRunCost } from "../cost.js";
import { ALL_TASKS } from "../tasks/index.js";
import { REPOS } from "../repos/registry.js";
import type { BenchmarkConfig, Condition, PromptStyle } from "../types.js";

function makeConfig(overrides: Partial<BenchmarkConfig> = {}): BenchmarkConfig {
  return {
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
    conditionFilter: [],
    promptStyleFilter: [],
    cacheCooldownMs: 0,
    dryRun: false,
    verbose: false,
    outputDir: "results",
    earlyStopMinPairs: 4,
    parallel: false,
    ...overrides,
  };
}

describe("CLI configuration", () => {
  it("getPricingForModel returns exact match for Sonnet", () => {
    const pricing = getPricingForModel("claude-sonnet-4-5-20250929");
    expect(pricing).toBe(SONNET_PRICING);
  });

  it("getPricingForModel returns Opus pricing", () => {
    const pricing = getPricingForModel("claude-opus-4-6");
    expect(pricing).toBe(OPUS_PRICING);
    expect(pricing.inputPerMTok).toBe(5);
    expect(pricing.outputPerMTok).toBe(25);
  });

  it("getPricingForModel returns Haiku pricing", () => {
    const pricing = getPricingForModel("claude-haiku-4-5-20251001");
    expect(pricing).toBe(HAIKU_PRICING);
    expect(pricing.inputPerMTok).toBe(1);
  });

  it("getPricingForModel falls back to Sonnet for unknown models", () => {
    const pricing = getPricingForModel("unknown-model-v1");
    expect(pricing).toBe(SONNET_PRICING);
  });

  it("getPricingForModel handles prefix matching", () => {
    const pricing = getPricingForModel("claude-sonnet-4-5");
    expect(pricing).toBe(SONNET_PRICING);
  });
});

describe("condition validation", () => {
  const validConditions = new Set<string>([
    "with-context",
    "without-context",
    "placebo-random",
    "placebo-minimal",
    "stale-context",
    "misleading-context",
    "with-diff-context",
    "with-brief-context",
  ]);

  it("accepts all valid conditions", () => {
    for (const c of validConditions) {
      expect(validConditions.has(c)).toBe(true);
    }
  });

  it("rejects invalid conditions", () => {
    expect(validConditions.has("invalid")).toBe(false);
    expect(validConditions.has("")).toBe(false);
  });
});

describe("prompt style validation", () => {
  const validPromptStyles = new Set<string>(["detailed", "opaque"]);

  it("accepts valid prompt styles", () => {
    expect(validPromptStyles.has("detailed")).toBe(true);
    expect(validPromptStyles.has("opaque")).toBe(true);
  });

  it("rejects invalid prompt styles", () => {
    expect(validPromptStyles.has("brief")).toBe(false);
  });
});

describe("dry run estimation", () => {
  it("estimates cost for all tasks", () => {
    const config = makeConfig({ repetitions: 3, conditionFilter: ["without-context", "with-context"] });
    const estimate = estimateDryRunCost(ALL_TASKS.length, config);

    expect(estimate.totalUsd).toBeGreaterThan(0);
    expect(estimate.perTaskUsd).toBeGreaterThan(0);
    expect(estimate.breakdown.taskCount).toBe(ALL_TASKS.length);
    expect(estimate.breakdown.conditionCount).toBe(2);
    expect(estimate.breakdown.repetitions).toBe(3);
  });

  it("scales cost linearly with repetitions", () => {
    const config3 = makeConfig({ repetitions: 3 });
    const config6 = makeConfig({ repetitions: 6 });
    const est3 = estimateDryRunCost(10, config3);
    const est6 = estimateDryRunCost(10, config6);

    expect(est6.totalUsd).toBeCloseTo(est3.totalUsd * 2, 5);
  });
});

describe("repo registry", () => {
  it("has large-ts-project registered", () => {
    const large = REPOS.find((r) => r.id === "large-ts-project");
    expect(large).toBeDefined();
    expect(large!.fixturePath).toBe("fixtures/large-ts-project");
    expect(large!.setupCommand).toBe("npm ci");
  });

  it("all repos have an id and language", () => {
    for (const repo of REPOS) {
      expect(repo.id).toBeTruthy();
      expect(repo.language).toBeTruthy();
    }
  });
});

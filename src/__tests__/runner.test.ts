import { describe, it, expect } from "vitest";
import { configHash, buildComparisons, buildSummary } from "../runner.js";
import type { BenchmarkConfig, SessionMetrics, TaskDefinition, Condition, EvaluationResult, TokenUsage, TurnMetrics } from "../types.js";
import { SONNET_PRICING } from "../cost.js";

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
    ...overrides,
  };
}

function makeSession(overrides: Partial<SessionMetrics> = {}): SessionMetrics {
  const tokens: TokenUsage = { inputTokens: 1000, outputTokens: 500, cacheCreationTokens: 200, cacheReadTokens: 300 };
  const evaluation: EvaluationResult = { passed: true, score: 1, criteria: [] };

  return {
    taskId: "test-task",
    repoId: "test-repo",
    condition: "without-context",
    repetition: 1,
    totalTokens: tokens,
    totalCostUsd: 0.05,
    turns: 5,
    turnDetails: [],
    toolCallCount: 10,
    toolCallsByType: { read: 3, write: 1, edit: 1, glob: 2, grep: 2, bash: 1, clarte_blast_radius: 0, clarte_test_map: 0, clarte_hidden_couplings: 0, clarte_check_change: 0 },
    explorationCalls: 8,
    editingCalls: 2,
    executionCalls: 0,
    firstEditTurn: 3,
    firstEditLatencyMs: 1000,
    totalDurationMs: 5000,
    setupDurationMs: 200,
    uniqueFilesRead: 3,
    filesReadButNeverEdited: 1,
    redundantFileReads: 0,
    cacheHitRate: 0.5,
    wastedTurns: 0,
    turnsAfterLastEdit: 0,
    peakInputTokens: 1000,
    evaluation,
    model: "claude-sonnet",
    ...overrides,
  };
}

describe("configHash", () => {
  it("returns a 16-char hex string", () => {
    const hash = configHash(makeConfig());
    expect(hash).toMatch(/^[a-f0-9]{16}$/);
  });

  it("same config produces same hash", () => {
    const a = configHash(makeConfig());
    const b = configHash(makeConfig());
    expect(a).toBe(b);
  });

  it("different model produces different hash", () => {
    const a = configHash(makeConfig({ model: "a" }));
    const b = configHash(makeConfig({ model: "b" }));
    expect(a).not.toBe(b);
  });
});

describe("buildComparisons", () => {
  const tasks: TaskDefinition[] = [
    {
      id: "test-task",
      repoId: "test-repo",
      category: "bug-fix",
      difficulty: "easy",
      promptStyle: "detailed",
      prompt: "test",
      evaluators: [],
    },
  ];

  it("returns empty array when no sessions", () => {
    const result = buildComparisons([], tasks, "without-context", ["with-context"]);
    expect(result).toEqual([]);
  });

  it("builds comparisons for matching sessions", () => {
    const sessions = [
      makeSession({ condition: "without-context" }),
      makeSession({ condition: "with-context" }),
    ];
    const result = buildComparisons(sessions, tasks, "without-context", ["with-context"]);
    expect(result.length).toBe(1);
    expect(result[0]!.taskId).toBe("test-task");
    expect(result[0]!.baselineCondition).toBe("without-context");
    expect(result[0]!.treatmentCondition).toBe("with-context");
  });
});

describe("buildSummary", () => {
  it("returns empty for no baseline sessions", () => {
    const result = buildSummary([], "without-context", ["with-context"]);
    expect(result).toEqual([]);
  });

  it("builds summary with matching treatment", () => {
    const sessions = [
      makeSession({ condition: "without-context" }),
      makeSession({ condition: "without-context", repetition: 2 }),
      makeSession({ condition: "with-context" }),
      makeSession({ condition: "with-context", repetition: 2 }),
    ];
    const result = buildSummary(sessions, "without-context", ["with-context"]);
    expect(result.length).toBe(1);
    expect(result[0]!.baseline.sampleSize).toBe(2);
    expect(result[0]!.treatment.sampleSize).toBe(2);
  });
});

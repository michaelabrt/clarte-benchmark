import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { writeJsonReport, writeMarkdownReport } from "../reporter.js";
import type {
  BenchmarkReport,
  SessionMetrics,
  TokenUsage,
  EvaluationResult,
  AggregatedMetrics,
  ConfidenceInterval,
  MetricDeltas,
  SummaryComparison,
} from "../types.js";
import { SONNET_PRICING } from "../cost.js";
import { emptyAggregatedMetrics, emptyDeltas } from "../stats.js";

let outputDir: string;

function makeTokens(): TokenUsage {
  return { inputTokens: 1000, outputTokens: 500, cacheCreationTokens: 200, cacheReadTokens: 300 };
}

function makeEvaluation(passed = true): EvaluationResult {
  return { passed, score: passed ? 1 : 0, criteria: [] };
}

function makeSession(overrides: Partial<SessionMetrics> = {}): SessionMetrics {
  return {
    taskId: "test-task",
    repoId: "test-repo",
    condition: "without-context",
    repetition: 1,
    totalTokens: makeTokens(),
    totalCostUsd: 0.05,
    turns: 5,
    turnDetails: [],
    toolCallCount: 10,
    toolCallsByType: { read: 3, write: 1, edit: 1, glob: 2, grep: 2, bash: 1, clarte_blast_radius: 0, clarte_test_map: 0, clarte_hidden_couplings: 0, clarte_check_change: 0 },
    explorationCalls: 7,
    editingCalls: 2,
    executionCalls: 1,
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
    evaluation: makeEvaluation(),
    model: "claude-sonnet",
    ...overrides,
  };
}

function makeReport(overrides: Partial<BenchmarkReport> = {}): BenchmarkReport {
  return {
    timestamp: "2025-01-15T10:00:00.000Z",
    clarteVersion: "1.0.0",
    gitSha: "abc1234",
    config: {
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
    },
    systemMetadata: {
      nodeVersion: "20.0.0",
      platform: "linux",
      arch: "x64",
      cpus: 8,
      memoryGb: 16,
      osVersion: "Linux 6.1",
    },
    fixtureChecksums: {},
    sessions: [makeSession()],
    skippedSessions: 0,
    comparisons: [],
    byDifficulty: [],
    byCategory: [],
    summary: [],
    ...overrides,
  };
}

beforeEach(async () => {
  outputDir = await mkdtemp(join(tmpdir(), "bench-reporter-test-"));
});

afterEach(async () => {
  await rm(outputDir, { recursive: true, force: true });
});

describe("writeJsonReport", () => {
  it("writes a valid JSON file", async () => {
    const report = makeReport();
    const filepath = await writeJsonReport(report, outputDir);

    expect(filepath).toContain(".json");
    const content = await readFile(filepath, "utf-8");
    const parsed = JSON.parse(content);
    expect(parsed.timestamp).toBe("2025-01-15T10:00:00.000Z");
    expect(parsed.clarteVersion).toBe("1.0.0");
    expect(parsed.sessions).toHaveLength(1);
  });

  it("includes correct filename format", async () => {
    const report = makeReport();
    const filepath = await writeJsonReport(report, outputDir);

    expect(filepath).toContain("benchmark-v1.0.0-2025-01-15.json");
  });
});

describe("writeMarkdownReport", () => {
  it("writes a markdown file with header", async () => {
    const report = makeReport();
    const filepath = await writeMarkdownReport(report, outputDir);

    expect(filepath).toContain(".md");
    const content = await readFile(filepath, "utf-8");
    expect(content).toContain("# Benchmark Report");
    expect(content).toContain("**Clarte:** 1.0.0");
    expect(content).toContain("**Model:** claude-sonnet-4-5-20250929");
  });

  it("includes session details table", async () => {
    const report = makeReport();
    const filepath = await writeMarkdownReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");

    expect(content).toContain("## Session Details");
    expect(content).toContain("test-task");
    expect(content).toContain("without-context");
    expect(content).toContain("PASS");
  });

  it("includes cost breakdown for non-empty sessions", async () => {
    const report = makeReport();
    const filepath = await writeMarkdownReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");

    expect(content).toContain("## Cost Breakdown");
    expect(content).toContain("Input");
    expect(content).toContain("Output");
    expect(content).toContain("Cache Write");
    expect(content).toContain("Cache Read");
  });

  it("includes limitations section", async () => {
    const report = makeReport();
    const filepath = await writeMarkdownReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");

    expect(content).toContain("## Limitations");
    expect(content).toContain("Cache hit rate");
    expect(content).toContain("Tool surface");
    expect(content).toContain("Evaluator-based pass/fail");
    expect(content).toContain("Paired design");
  });

  it("shows summary when comparisons exist", async () => {
    const agg = emptyAggregatedMetrics();
    agg.sampleSize = 3;
    const deltas = emptyDeltas();
    const summary: SummaryComparison = {
      baselineCondition: "without-context",
      treatmentCondition: "with-context",
      baseline: agg,
      treatment: agg,
      deltas,
    };
    const report = makeReport({ summary: [summary] });
    const filepath = await writeMarkdownReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");

    expect(content).toContain("## Summary");
    expect(content).toContain("With Context");
    expect(content).toContain("Without Context");
  });

  it("includes verbose appendix when verbose is true", async () => {
    const report = makeReport();
    report.config.verbose = true;
    const filepath = await writeMarkdownReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");

    expect(content).toContain("## Session Detail Appendix");
    expect(content).toContain("Turn sequence");
    expect(content).toContain("Evaluator results");
  });

  it("shows skipped sessions count when > 0", async () => {
    const report = makeReport({ skippedSessions: 2 });
    const filepath = await writeMarkdownReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");

    expect(content).toContain("**Skipped sessions:** 2");
  });
});

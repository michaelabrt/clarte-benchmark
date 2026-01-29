import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { writeCsvReport } from "../csv-reporter.js";
import type { BenchmarkReport, SessionMetrics, TokenUsage, EvaluationResult } from "../types.js";
import { SONNET_PRICING } from "../cost.js";

let outputDir: string;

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
    evaluation,
    model: "claude-sonnet",
    ...overrides,
  };
}

function makeReport(sessions: SessionMetrics[] = [makeSession()]): BenchmarkReport {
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
    sessions,
    skippedSessions: 0,
    comparisons: [],
    byDifficulty: [],
    byCategory: [],
    summary: [],
  };
}

beforeEach(async () => {
  outputDir = await mkdtemp(join(tmpdir(), "bench-csv-test-"));
});

afterEach(async () => {
  await rm(outputDir, { recursive: true, force: true });
});

describe("writeCsvReport", () => {
  it("writes a CSV file with headers", async () => {
    const report = makeReport();
    const filepath = await writeCsvReport(report, outputDir);

    expect(filepath).toContain(".csv");
    const content = await readFile(filepath, "utf-8");
    const lines = content.trim().split("\n");

    // Header row + 1 data row
    expect(lines.length).toBe(2);
    expect(lines[0]).toContain("taskId");
    expect(lines[0]).toContain("totalCostUsd");
    expect(lines[0]).toContain("wastedTurns");
  });

  it("includes correct data values", async () => {
    const report = makeReport();
    const filepath = await writeCsvReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");
    const lines = content.trim().split("\n");
    const dataLine = lines[1]!;

    expect(dataLine).toContain("test-task");
    expect(dataLine).toContain("test-repo");
    expect(dataLine).toContain("without-context");
  });

  it("handles multiple sessions", async () => {
    const sessions = [
      makeSession({ repetition: 1 }),
      makeSession({ repetition: 2, condition: "with-context" }),
    ];
    const report = makeReport(sessions);
    const filepath = await writeCsvReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");
    const lines = content.trim().split("\n");

    // Header + 2 data rows
    expect(lines.length).toBe(3);
  });

  it("handles empty sessions", async () => {
    const report = makeReport([]);
    const filepath = await writeCsvReport(report, outputDir);
    const content = await readFile(filepath, "utf-8");
    const lines = content.trim().split("\n");

    // Header only
    expect(lines.length).toBe(1);
  });
});

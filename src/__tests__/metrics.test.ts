import { describe, it, expect } from "vitest";
import { createMetricsCollector } from "../metrics.js";
import { SONNET_PRICING } from "../cost.js";
import type { ToolCallRecord, TokenUsage } from "../types.js";

function makeTokens(input = 1000, output = 500): TokenUsage {
  return {
    inputTokens: input,
    outputTokens: output,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
  };
}

function makeToolCall(
  tool: ToolCallRecord["tool"],
  category: ToolCallRecord["category"],
  targetPath?: string,
): ToolCallRecord {
  return {
    tool,
    category,
    durationMs: 10,
    success: true,
    timestamp: Date.now(),
    targetPath,
  };
}

describe("MetricsCollector", () => {
  it("aggregates tokens across turns", () => {
    const collector = createMetricsCollector();

    collector.recordTurn(1, makeTokens(1000, 500), [], 100);
    collector.recordTurn(2, makeTokens(2000, 800), [], 200);

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      150,
    );

    expect(session.totalTokens.inputTokens).toBe(3000);
    expect(session.totalTokens.outputTokens).toBe(1300);
    expect(session.turns).toBe(2);
    expect(session.setupDurationMs).toBe(150);
  });

  it("counts tool calls by type and category", () => {
    const collector = createMetricsCollector();

    collector.recordTurn(
      1,
      makeTokens(),
      [makeToolCall("read", "exploration"), makeToolCall("glob", "exploration")],
      100,
    );
    collector.recordTurn(
      2,
      makeTokens(),
      [makeToolCall("write", "editing"), makeToolCall("read", "exploration")],
      100,
    );

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    expect(session.toolCallCount).toBe(4);
    expect(session.explorationCalls).toBe(3);
    expect(session.editingCalls).toBe(1);
    expect(session.executionCalls).toBe(0);
    expect(session.toolCallsByType.read).toBe(2);
    expect(session.toolCallsByType.glob).toBe(1);
    expect(session.toolCallsByType.write).toBe(1);
  });

  it("counts execution calls", () => {
    const collector = createMetricsCollector();

    collector.recordTurn(
      1,
      makeTokens(),
      [
        makeToolCall("bash", "execution"),
        makeToolCall("bash", "execution"),
        makeToolCall("read", "exploration"),
      ],
      100,
    );

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    expect(session.executionCalls).toBe(2);
    expect(session.explorationCalls).toBe(1);
  });

  it("tracks first edit turn", () => {
    const collector = createMetricsCollector();

    collector.recordTurn(
      1,
      makeTokens(),
      [makeToolCall("read", "exploration")],
      100,
    );
    collector.recordTurn(
      2,
      makeTokens(),
      [makeToolCall("read", "exploration")],
      100,
    );
    collector.recordTurn(
      3,
      makeTokens(),
      [makeToolCall("edit", "editing")],
      100,
    );

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    expect(session.firstEditTurn).toBe(3);
    expect(session.firstEditLatencyMs).toBeGreaterThan(0);
  });

  it("returns null first edit when no editing happens", () => {
    const collector = createMetricsCollector();

    collector.recordTurn(
      1,
      makeTokens(),
      [makeToolCall("read", "exploration")],
      100,
    );

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    expect(session.firstEditTurn).toBeNull();
    expect(session.firstEditLatencyMs).toBeNull();
  });

  it("tracks unique files read", () => {
    const collector = createMetricsCollector();

    collector.recordTurn(
      1,
      makeTokens(),
      [
        makeToolCall("read", "exploration", "src/a.ts"),
        makeToolCall("read", "exploration", "src/b.ts"),
      ],
      100,
    );
    collector.recordTurn(
      2,
      makeTokens(),
      [
        makeToolCall("read", "exploration", "src/a.ts"), // duplicate
        makeToolCall("read", "exploration", "src/c.ts"),
      ],
      100,
    );

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    expect(session.uniqueFilesRead).toBe(3);
  });

  it("computes filesReadButNeverEdited", () => {
    const collector = createMetricsCollector();

    collector.recordTurn(
      1,
      makeTokens(),
      [
        makeToolCall("read", "exploration", "src/a.ts"),
        makeToolCall("read", "exploration", "src/b.ts"),
        makeToolCall("read", "exploration", "src/c.ts"),
      ],
      100,
    );
    collector.recordTurn(
      2,
      makeTokens(),
      [
        makeToolCall("edit", "editing", "src/a.ts"),
      ],
      100,
    );

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    // Read: a, b, c. Written: a. Files read but never edited: b, c
    expect(session.filesReadButNeverEdited).toBe(2);
  });

  it("tracks redundant file reads", () => {
    const collector = createMetricsCollector();

    collector.recordTurn(
      1,
      makeTokens(),
      [
        makeToolCall("read", "exploration", "src/a.ts"),
        makeToolCall("read", "exploration", "src/b.ts"),
      ],
      100,
    );
    collector.recordTurn(
      2,
      makeTokens(),
      [
        makeToolCall("read", "exploration", "src/a.ts"), // redundant
        makeToolCall("read", "exploration", "src/a.ts"), // redundant
        makeToolCall("read", "exploration", "src/b.ts"), // redundant
      ],
      100,
    );

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    // Total reads: 5, unique files: 2, redundant: 3
    expect(session.redundantFileReads).toBe(3);
  });

  it("computes cache hit rate as cacheRead / (cacheRead + input)", () => {
    const collector = createMetricsCollector();

    const tokens: TokenUsage = {
      inputTokens: 800,
      outputTokens: 200,
      cacheCreationTokens: 200,
      cacheReadTokens: 500,
    };

    collector.recordTurn(1, tokens, [], 100);

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    // cacheReadTokens / (cacheReadTokens + inputTokens) = 500 / (500 + 800) = 500/1300
    expect(session.cacheHitRate).toBeCloseTo(500 / 1300, 5);
  });

  it("returns 0 cache hit rate when no input tokens", () => {
    const collector = createMetricsCollector();

    const tokens: TokenUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    };

    collector.recordTurn(1, tokens, [], 100);

    const session = collector.finalize(
      "test-task",
      "test-repo",
      "without-context",
      1,
      { passed: true, score: 1, criteria: [] },
      "claude-sonnet",
      SONNET_PRICING,
      0,
    );

    expect(session.cacheHitRate).toBe(0);
  });
});

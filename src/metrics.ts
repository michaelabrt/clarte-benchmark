import type {
  Condition,
  TokenUsage,
  ToolCallRecord,
  TurnMetrics,
  ToolName,
  SessionMetrics,
  EvaluationResult,
} from "./types.js";
import { estimateCost } from "./cost.js";
import type { ModelPricing } from "./types.js";

export interface MetricsCollector {
  recordTurn(
    turnNumber: number,
    tokens: TokenUsage,
    toolCalls: ToolCallRecord[],
    durationMs: number,
  ): void;
  finalize(
    taskId: string,
    repoId: string,
    condition: Condition,
    repetition: number,
    evaluation: EvaluationResult,
    model: string,
    pricing: ModelPricing,
    setupDurationMs: number,
  ): SessionMetrics;
}

export function createMetricsCollector(): MetricsCollector {
  const turns: TurnMetrics[] = [];
  const startTime = performance.now();
  let firstEditTurn: number | null = null;
  let firstEditTimestamp: number | null = null;
  let lastEditTurn: number | null = null;
  let wastedTurns = 0;
  let peakInputTokens = 0;
  const filesRead = new Set<string>();
  const filesWritten = new Set<string>();
  const fileReadCounts = new Map<string, number>();

  return {
    recordTurn(turnNumber, tokens, toolCalls, durationMs) {
      turns.push({ turnNumber, tokens, toolCalls, durationMs });

      // Track peak input tokens (cumulative proxy for context window usage)
      peakInputTokens = Math.max(peakInputTokens, tokens.inputTokens);

      const hasEdit = toolCalls.some((tc) => tc.category === "editing");

      if (firstEditTurn === null && hasEdit) {
        firstEditTurn = turnNumber;
        firstEditTimestamp = performance.now();
      }

      if (hasEdit) {
        lastEditTurn = turnNumber;
      }

      // Track files read and written
      const prevReadCount = filesRead.size;
      for (const tc of toolCalls) {
        if (tc.targetPath) {
          if (tc.tool === "read") {
            filesRead.add(tc.targetPath);
            fileReadCounts.set(
              tc.targetPath,
              (fileReadCounts.get(tc.targetPath) ?? 0) + 1,
            );
          } else if (tc.tool === "write" || tc.tool === "edit") {
            filesWritten.add(tc.targetPath);
          }
        }
      }

      // A wasted turn: no edit and no new unique file read
      const newUniqueReads = filesRead.size - prevReadCount;
      if (!hasEdit && newUniqueReads === 0) {
        wastedTurns++;
      }
    },

    finalize(taskId, repoId, condition, repetition, evaluation, model, pricing, setupDurationMs) {
      const totalTokens: TokenUsage = {
        inputTokens: 0,
        outputTokens: 0,
        cacheCreationTokens: 0,
        cacheReadTokens: 0,
      };

      const toolCallsByType: Record<ToolName, number> = {
        read: 0,
        write: 0,
        edit: 0,
        glob: 0,
        grep: 0,
        bash: 0,
        clarte_blast_radius: 0,
        clarte_test_map: 0,
        clarte_hidden_couplings: 0,
        clarte_check_change: 0,
      };

      let toolCallCount = 0;
      let explorationCalls = 0;
      let editingCalls = 0;
      let executionCalls = 0;

      for (const turn of turns) {
        totalTokens.inputTokens += turn.tokens.inputTokens;
        totalTokens.outputTokens += turn.tokens.outputTokens;
        totalTokens.cacheCreationTokens += turn.tokens.cacheCreationTokens;
        totalTokens.cacheReadTokens += turn.tokens.cacheReadTokens;

        for (const tc of turn.toolCalls) {
          toolCallCount++;
          toolCallsByType[tc.tool]++;
          if (tc.category === "exploration") explorationCalls++;
          else if (tc.category === "editing") editingCalls++;
          else executionCalls++;
        }
      }

      const totalDurationMs = performance.now() - startTime;
      const firstEditLatencyMs =
        firstEditTimestamp !== null ? firstEditTimestamp - startTime : null;

      const uniqueFilesRead = filesRead.size;
      const filesReadButNeverEdited = [...filesRead].filter(
        (f) => !filesWritten.has(f),
      ).length;

      // Count redundant reads: total reads minus unique files
      let totalReads = 0;
      for (const count of fileReadCounts.values()) {
        totalReads += count;
      }
      const redundantFileReads = totalReads - uniqueFilesRead;

      // Standard cache hit rate: cacheRead / (cacheRead + input)
      const totalRequested = totalTokens.cacheReadTokens + totalTokens.inputTokens;
      const cacheHitRate =
        totalRequested > 0 ? totalTokens.cacheReadTokens / totalRequested : 0;

      const turnsAfterLastEdit = lastEditTurn !== null
        ? turns.length - lastEditTurn
        : 0;

      return {
        taskId,
        repoId,
        condition,
        repetition,
        totalTokens,
        totalCostUsd: estimateCost(totalTokens, pricing),
        turns: turns.length,
        turnDetails: turns,
        toolCallCount,
        toolCallsByType,
        explorationCalls,
        editingCalls,
        executionCalls,
        firstEditTurn,
        firstEditLatencyMs,
        totalDurationMs,
        setupDurationMs,
        uniqueFilesRead,
        filesReadButNeverEdited,
        redundantFileReads,
        cacheHitRate,
        wastedTurns,
        turnsAfterLastEdit,
        peakInputTokens,
        evaluation,
        model,
      };
    },
  };
}

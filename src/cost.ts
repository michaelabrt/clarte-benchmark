import type { ModelPricing, TokenUsage, BenchmarkConfig } from "./types.js";

export const SONNET_PRICING: ModelPricing = {
  inputPerMTok: 3,
  outputPerMTok: 15,
  cacheWritePerMTok: 3.75,
  cacheReadPerMTok: 0.3,
};

export function estimateCost(tokens: TokenUsage, pricing: ModelPricing): number {
  return (
    (tokens.inputTokens * pricing.inputPerMTok) / 1_000_000 +
    (tokens.outputTokens * pricing.outputPerMTok) / 1_000_000 +
    (tokens.cacheCreationTokens * pricing.cacheWritePerMTok) / 1_000_000 +
    (tokens.cacheReadTokens * pricing.cacheReadPerMTok) / 1_000_000
  );
}

export interface DryRunEstimate {
  totalUsd: number;
  perTaskUsd: number;
  breakdown: {
    taskCount: number;
    conditionCount: number;
    repetitions: number;
    totalSessions: number;
    estimatedTurnsPerTask: number;
    estimatedInputPerTurn: number;
    estimatedOutputPerTurn: number;
  };
}

export function estimateDryRunCost(
  taskCount: number,
  config: BenchmarkConfig,
): DryRunEstimate {
  const conditionCount = config.conditionFilter.length || 2;
  const totalSessions = taskCount * conditionCount * config.repetitions;
  const estimatedTurnsPerTask = 10;
  const estimatedInputPerTurn = 8_000;
  const estimatedOutputPerTurn = 2_000;

  const tokensPerSession: TokenUsage = {
    inputTokens: estimatedInputPerTurn * estimatedTurnsPerTask,
    outputTokens: estimatedOutputPerTurn * estimatedTurnsPerTask,
    cacheCreationTokens: estimatedInputPerTurn, // First turn creates cache
    cacheReadTokens: estimatedInputPerTurn * (estimatedTurnsPerTask - 1) * 0.8, // ~80% cache hit rate
  };

  const perTaskUsd = estimateCost(tokensPerSession, config.pricing);
  const totalUsd = perTaskUsd * totalSessions;

  return {
    totalUsd,
    perTaskUsd,
    breakdown: {
      taskCount,
      conditionCount,
      repetitions: config.repetitions,
      totalSessions,
      estimatedTurnsPerTask,
      estimatedInputPerTurn,
      estimatedOutputPerTurn,
    },
  };
}

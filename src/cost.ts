import type { ModelPricing, TokenUsage, BenchmarkConfig } from "./types.js";

export const SONNET_PRICING: ModelPricing = {
  inputPerMTok: 3,
  outputPerMTok: 15,
  cacheWritePerMTok: 3.75,
  cacheReadPerMTok: 0.3,
};

/** Known pricing for common Claude models */
const MODEL_PRICING: Record<string, ModelPricing> = {
  "claude-sonnet-4-5-20250929": SONNET_PRICING,
  "claude-sonnet-4-5": SONNET_PRICING,
  "claude-opus-4-6": {
    inputPerMTok: 15,
    outputPerMTok: 75,
    cacheWritePerMTok: 18.75,
    cacheReadPerMTok: 1.5,
  },
  "claude-haiku-4-5-20251001": {
    inputPerMTok: 0.8,
    outputPerMTok: 4,
    cacheWritePerMTok: 1,
    cacheReadPerMTok: 0.08,
  },
  "claude-haiku-4-5": {
    inputPerMTok: 0.8,
    outputPerMTok: 4,
    cacheWritePerMTok: 1,
    cacheReadPerMTok: 0.08,
  },
};

/**
 * Get pricing for a model ID, with prefix matching and Sonnet fallback.
 */
export function getPricingForModel(modelId: string): ModelPricing {
  // Exact match first
  const exact = MODEL_PRICING[modelId];
  if (exact) return exact;

  // Prefix match (e.g., "claude-sonnet-4-5" matches "claude-sonnet-4-5-20250929")
  for (const [key, pricing] of Object.entries(MODEL_PRICING)) {
    if (modelId.startsWith(key) || key.startsWith(modelId)) {
      return pricing;
    }
  }

  // Default to Sonnet pricing
  return SONNET_PRICING;
}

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

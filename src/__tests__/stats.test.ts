import { describe, it, expect } from "vitest";
import {
  medianOf,
  iqrOf,
  aggregateMetrics,
  computeDeltas,
  mannWhitneyU,
  wilcoxonSignedRank,
  bootstrapCI,
  cliffsDelta,
  fisherExact,
  computeStatisticalTests,
} from "../stats.js";
import type { SessionMetrics, TokenUsage, EvaluationResult } from "../types.js";

describe("medianOf", () => {
  it("returns 0 for empty array", () => {
    expect(medianOf([])).toBe(0);
  });

  it("returns the middle value for odd-length array", () => {
    expect(medianOf([1, 3, 5])).toBe(3);
    expect(medianOf([10, 20, 30, 40, 50])).toBe(30);
  });

  it("returns the average of two middle values for even-length array", () => {
    expect(medianOf([1, 2, 3, 4])).toBe(2.5);
    expect(medianOf([10, 20])).toBe(15);
  });

  it("handles unsorted input", () => {
    expect(medianOf([5, 1, 3])).toBe(3);
    expect(medianOf([4, 1, 3, 2])).toBe(2.5);
  });

  it("returns the value for single-element array", () => {
    expect(medianOf([42])).toBe(42);
  });
});

describe("iqrOf", () => {
  it("returns 0 for fewer than 2 samples", () => {
    expect(iqrOf([])).toBe(0);
    expect(iqrOf([1])).toBe(0);
  });

  it("computes IQR for 2 samples using interpolation", () => {
    // With interpolation: Q1=percentile(0.25), Q3=percentile(0.75)
    // For [1, 3]: idx_25 = 0.25, idx_75 = 0.75
    // Q1 = 1*0.75 + 3*0.25 = 1.5, Q3 = 1*0.25 + 3*0.75 = 2.5 → IQR = 1
    expect(iqrOf([1, 3])).toBeCloseTo(1, 5);
  });

  it("computes IQR for 4 samples using interpolation", () => {
    // Sorted: [1, 2, 3, 4]
    // Q1 at 0.25*(4-1)=0.75 → 1*0.25 + 2*0.75 = 1.75
    // Q3 at 0.75*(4-1)=2.25 → 3*0.75 + 4*0.25 = 3.25
    // IQR = 3.25 - 1.75 = 1.5
    expect(iqrOf([1, 2, 3, 4])).toBeCloseTo(1.5, 5);
  });

  it("computes IQR for 8 samples", () => {
    // Sorted: [1, 2, 3, 4, 5, 6, 7, 8]
    // Q1 at 0.25*7=1.75 → 2*0.25 + 3*0.75 = 2.75
    // Q3 at 0.75*7=5.25 → 6*0.75 + 7*0.25 = 6.25
    // IQR = 6.25 - 2.75 = 3.5
    expect(iqrOf([1, 2, 3, 4, 5, 6, 7, 8])).toBeCloseTo(3.5, 5);
  });

  it("handles unsorted input", () => {
    expect(iqrOf([4, 1, 3, 2])).toBeCloseTo(1.5, 5);
  });
});

describe("mannWhitneyU", () => {
  it("returns p=1 for empty arrays", () => {
    expect(mannWhitneyU([], [1, 2]).pValue).toBe(1);
    expect(mannWhitneyU([1, 2], []).pValue).toBe(1);
  });

  it("detects significant difference for clearly different samples", () => {
    const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const b = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
    const result = mannWhitneyU(a, b);
    expect(result.pValue).toBeLessThan(0.05);
  });

  it("returns non-significant for identical samples", () => {
    const a = [5, 5, 5, 5, 5];
    const b = [5, 5, 5, 5, 5];
    const result = mannWhitneyU(a, b);
    expect(result.pValue).toBeCloseTo(1, 5);
  });

  it("handles ties correctly", () => {
    const a = [1, 2, 3, 3, 4];
    const b = [3, 3, 4, 5, 6];
    const result = mannWhitneyU(a, b);
    expect(result.pValue).toBeGreaterThan(0);
    expect(result.pValue).toBeLessThanOrEqual(1);
  });
});

describe("wilcoxonSignedRank", () => {
  it("returns p=1 for mismatched or empty arrays", () => {
    expect(wilcoxonSignedRank([], []).pValue).toBe(1);
    expect(wilcoxonSignedRank([1, 2], [1]).pValue).toBe(1);
  });

  it("returns p=1 when all differences are zero", () => {
    const result = wilcoxonSignedRank([5, 5, 5], [5, 5, 5]);
    expect(result.pValue).toBe(1);
  });

  it("detects significant difference for systematic shift", () => {
    const a = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    const b = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const result = wilcoxonSignedRank(a, b);
    expect(result.pValue).toBeLessThan(0.05);
  });
});

describe("bootstrapCI", () => {
  it("returns null for fewer than 3 samples", () => {
    expect(bootstrapCI([])).toBeNull();
    expect(bootstrapCI([1])).toBeNull();
    expect(bootstrapCI([1, 2])).toBeNull();
  });

  it("returns a valid confidence interval", () => {
    const data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const ci = bootstrapCI(data);
    expect(ci).not.toBeNull();
    expect(ci!.level).toBe(0.95);
    expect(ci!.lower).toBeLessThanOrEqual(ci!.upper);
    // Median is 5.5, CI should contain it
    expect(ci!.lower).toBeLessThanOrEqual(5.5);
    expect(ci!.upper).toBeGreaterThanOrEqual(5.5);
  });

  it("is deterministic (same seed)", () => {
    const data = [3, 7, 1, 9, 5];
    const ci1 = bootstrapCI(data);
    const ci2 = bootstrapCI(data);
    expect(ci1!.lower).toBe(ci2!.lower);
    expect(ci1!.upper).toBe(ci2!.upper);
  });
});

describe("cliffsDelta", () => {
  it("returns 0 for empty arrays", () => {
    expect(cliffsDelta([], [1]).delta).toBe(0);
    expect(cliffsDelta([1], []).delta).toBe(0);
  });

  it("returns delta=1 when all a > all b", () => {
    const result = cliffsDelta([10, 20, 30], [1, 2, 3]);
    expect(result.delta).toBe(1);
    expect(result.label).toBe("large");
  });

  it("returns delta=-1 when all a < all b", () => {
    const result = cliffsDelta([1, 2, 3], [10, 20, 30]);
    expect(result.delta).toBe(-1);
    expect(result.label).toBe("large");
  });

  it("returns delta=0 for identical samples", () => {
    const result = cliffsDelta([5, 5, 5], [5, 5, 5]);
    expect(result.delta).toBe(0);
    expect(result.label).toBe("negligible");
  });

  it("classifies effect sizes correctly", () => {
    // negligible: |d| < 0.147
    // [5,5,5,5] vs [5,5,5,5] → delta=0 → negligible
    expect(cliffsDelta([5, 5, 5, 5], [5, 5, 5, 5]).label).toBe("negligible");
    // [5,5,5,6] vs [5,5,5,5] → delta=4/16=0.25 → small (0.147 ≤ |d| < 0.33)
    expect(cliffsDelta([5, 5, 5, 6], [5, 5, 5, 5]).label).toBe("small");
  });
});

describe("fisherExact", () => {
  it("returns p=1 for equal proportions", () => {
    const result = fisherExact(5, 10, 5, 10);
    expect(result.pValue).toBeCloseTo(1, 1);
  });

  it("detects significant difference for extreme proportions", () => {
    // 10/10 pass vs 0/10 pass
    const result = fisherExact(10, 10, 0, 10);
    expect(result.pValue).toBeLessThan(0.001);
  });

  it("returns p <= 1", () => {
    const result = fisherExact(3, 5, 4, 5);
    expect(result.pValue).toBeLessThanOrEqual(1);
    expect(result.pValue).toBeGreaterThan(0);
  });
});

function makeSession(overrides: Partial<SessionMetrics> = {}): SessionMetrics {
  const tokens: TokenUsage = {
    inputTokens: 1000,
    outputTokens: 500,
    cacheCreationTokens: 100,
    cacheReadTokens: 50,
  };

  const evaluation: EvaluationResult = {
    passed: true,
    score: 1,
    criteria: [],
  };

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
    toolCallsByType: { read: 3, write: 1, edit: 1, glob: 2, grep: 2, bash: 1 },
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
    evaluation,
    model: "claude-sonnet",
    ...overrides,
  };
}

describe("aggregateMetrics", () => {
  it("computes medians for single session", () => {
    const result = aggregateMetrics([makeSession()]);
    expect(result.sampleSize).toBe(1);
    expect(result.medianInputTokens).toBe(1000);
    expect(result.medianTurns).toBe(5);
    expect(result.medianUniqueFilesRead).toBe(3);
    expect(result.medianFilesReadButNeverEdited).toBe(1);
    expect(result.medianRedundantFileReads).toBe(0);
    expect(result.medianCacheHitRate).toBe(0.5);
    expect(result.medianScore).toBe(1);
    expect(result.passRate).toBe(1);
  });

  it("computes medians for multiple sessions", () => {
    const sessions = [
      makeSession({ totalCostUsd: 0.01, turns: 3 }),
      makeSession({ totalCostUsd: 0.05, turns: 5 }),
      makeSession({ totalCostUsd: 0.10, turns: 7 }),
    ];
    const result = aggregateMetrics(sessions);
    expect(result.sampleSize).toBe(3);
    expect(result.medianTotalCost).toBe(0.05);
    expect(result.medianTurns).toBe(5);
  });

  it("computes IQR using linear interpolation", () => {
    // With 3 sessions of identical values, IQR should be 0
    const result = aggregateMetrics([
      makeSession(),
      makeSession(),
      makeSession(),
    ]);
    expect(result.iqrInputTokens).toBe(0);
    expect(result.iqrTurns).toBe(0);
  });

  it("computes pass rate correctly", () => {
    const sessions = [
      makeSession({ evaluation: { passed: true, score: 1, criteria: [] } }),
      makeSession({ evaluation: { passed: false, score: 0, criteria: [] } }),
      makeSession({ evaluation: { passed: true, score: 1, criteria: [] } }),
    ];
    const result = aggregateMetrics(sessions);
    expect(result.passRate).toBeCloseTo(2 / 3);
  });

  it("computes bootstrap CIs for sufficient samples", () => {
    const sessions = Array.from({ length: 5 }, (_, i) =>
      makeSession({ totalCostUsd: 0.01 * (i + 1) }),
    );
    const result = aggregateMetrics(sessions);
    expect(result.ciCost).not.toBeNull();
    expect(result.ciCost!.level).toBe(0.95);
  });

  it("returns null CIs for insufficient samples", () => {
    const result = aggregateMetrics([makeSession(), makeSession()]);
    expect(result.ciCost).toBeNull();
  });
});

describe("computeDeltas", () => {
  it("computes percentage deltas", () => {
    const baseline = aggregateMetrics([
      makeSession({ totalCostUsd: 0.10, turns: 10 }),
    ]);
    const treatment = aggregateMetrics([
      makeSession({ totalCostUsd: 0.05, turns: 5 }),
    ]);

    const deltas = computeDeltas(baseline, treatment);
    expect(deltas.costDelta).toBeCloseTo(-0.5); // 50% reduction
    expect(deltas.turnsDelta).toBeCloseTo(-0.5);
  });

  it("returns null for zero-to-nonzero baseline", () => {
    const baseline = aggregateMetrics([makeSession({ totalCostUsd: 0 })]);
    const treatment = aggregateMetrics([makeSession({ totalCostUsd: 0.05 })]);

    const deltas = computeDeltas(baseline, treatment);
    expect(deltas.costDelta).toBeNull();
  });

  it("returns 0 for zero-to-zero baseline", () => {
    const baseline = aggregateMetrics([makeSession({ totalCostUsd: 0 })]);
    const treatment = aggregateMetrics([makeSession({ totalCostUsd: 0 })]);

    const deltas = computeDeltas(baseline, treatment);
    expect(deltas.costDelta).toBe(0);
  });

  it("computes absolute deltas for pass rate", () => {
    const baseline = aggregateMetrics([
      makeSession({ evaluation: { passed: false, score: 0, criteria: [] } }),
    ]);
    const treatment = aggregateMetrics([
      makeSession({ evaluation: { passed: true, score: 1, criteria: [] } }),
    ]);

    const deltas = computeDeltas(baseline, treatment);
    expect(deltas.passRateDelta).toBe(1);
    expect(deltas.scoreDelta).toBe(1);
  });

  it("computes absolute delta for cache hit rate", () => {
    const baseline = aggregateMetrics([makeSession({ cacheHitRate: 0.3 })]);
    const treatment = aggregateMetrics([makeSession({ cacheHitRate: 0.8 })]);

    const deltas = computeDeltas(baseline, treatment);
    expect(deltas.cacheHitRateDelta).toBeCloseTo(0.5);
  });

  it("includes new metric deltas", () => {
    const baseline = aggregateMetrics([makeSession({ uniqueFilesRead: 10 })]);
    const treatment = aggregateMetrics([makeSession({ uniqueFilesRead: 5 })]);

    const deltas = computeDeltas(baseline, treatment);
    expect(deltas.uniqueFilesReadDelta).toBeCloseTo(-0.5);
  });
});

describe("computeStatisticalTests", () => {
  it("runs tests for all metrics", () => {
    const baseline = Array.from({ length: 10 }, () => makeSession({ totalCostUsd: 0.10 }));
    const treatment = Array.from({ length: 10 }, () => makeSession({ totalCostUsd: 0.05 }));

    const tests = computeStatisticalTests(baseline, treatment);

    expect(tests["cost"]).toBeDefined();
    expect(tests["cost"]!.testName).toBe("Mann-Whitney U");
    expect(tests["cost"]!.effectSizeLabel).toBeDefined();
    expect(tests["passRate"]).toBeDefined();
    expect(tests["passRate"]!.testName).toBe("Fisher's exact");
  });

  it("detects significant cost difference", () => {
    const baseline = Array.from({ length: 10 }, (_, i) => makeSession({ totalCostUsd: 0.10 + i * 0.01 }));
    const treatment = Array.from({ length: 10 }, (_, i) => makeSession({ totalCostUsd: 0.01 + i * 0.001 }));

    const tests = computeStatisticalTests(baseline, treatment);
    expect(tests["cost"]!.significant).toBe(true);
    expect(tests["cost"]!.pValue).toBeLessThan(0.05);
  });
});

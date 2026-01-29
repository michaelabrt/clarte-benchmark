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
  benjaminiHochberg,
} from "../stats.js";
import type { SessionMetrics, TokenUsage, EvaluationResult, StatisticalTest, Condition } from "../types.js";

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

  it("uses exact test for small samples (n1=n2=5, fully separated)", () => {
    const a = [1, 2, 3, 4, 5];
    const b = [6, 7, 8, 9, 10];
    const result = mannWhitneyU(a, b);
    // U=0, exact p = 2/C(10,5) = 2/252 ≈ 0.00794
    expect(result.u).toBe(0);
    expect(result.pValue).toBeCloseTo(0.00794, 3);
  });

  it("uses exact test for overlapping small samples", () => {
    const a = [1, 3, 5, 7, 9];
    const b = [2, 4, 6, 8, 10];
    const result = mannWhitneyU(a, b);
    // Overlapping samples should give higher p-value
    expect(result.pValue).toBeGreaterThan(0.05);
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
  it("returns null for fewer than 5 samples", () => {
    expect(bootstrapCI([])).toBeNull();
    expect(bootstrapCI([1])).toBeNull();
    expect(bootstrapCI([1, 2])).toBeNull();
    expect(bootstrapCI([1, 2, 3])).toBeNull();
    expect(bootstrapCI([1, 2, 3, 4])).toBeNull();
  });

  it("returns percentile CI for n=7 (small sample, no BCa)", () => {
    const data = [2, 4, 6, 8, 10, 12, 14];
    const ci = bootstrapCI(data);
    expect(ci).not.toBeNull();
    expect(ci!.level).toBe(0.95);
    expect(ci!.lower).toBeLessThanOrEqual(ci!.upper);
    // Median is 8, CI should contain it
    expect(ci!.lower).toBeLessThanOrEqual(8);
    expect(ci!.upper).toBeGreaterThanOrEqual(8);
  });

  it("returns BCa CI for n=12 (large sample)", () => {
    const data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const ci = bootstrapCI(data);
    expect(ci).not.toBeNull();
    expect(ci!.level).toBe(0.95);
    expect(ci!.lower).toBeLessThanOrEqual(ci!.upper);
    // Median is 6.5, CI should contain it
    expect(ci!.lower).toBeLessThanOrEqual(6.5);
    expect(ci!.upper).toBeGreaterThanOrEqual(6.5);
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

  it("returns null CIs for insufficient samples (n < 5)", () => {
    const result = aggregateMetrics([makeSession(), makeSession()]);
    expect(result.ciCost).toBeNull();
    // n=4 should also return null
    const result4 = aggregateMetrics([makeSession(), makeSession(), makeSession(), makeSession()]);
    expect(result4.ciCost).toBeNull();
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

function makeStatTest(pValue: number | null): StatisticalTest {
  return {
    pValue,
    testName: "test",
    significant: pValue != null && pValue < 0.05,
    effectSize: null,
    effectSizeLabel: null,
    adjustedPValue: null,
    adjustedSignificant: false,
  };
}

describe("benjaminiHochberg", () => {
  it("handles empty array", () => {
    benjaminiHochberg([]);
    // no error
  });

  it("adjusts p-values for 3 tests with known ordering", () => {
    const tests = [
      makeStatTest(0.01),
      makeStatTest(0.04),
      makeStatTest(0.03),
    ];
    benjaminiHochberg(tests);

    // Sorted: 0.01 (rank 1), 0.03 (rank 2), 0.04 (rank 3)
    // adj: 0.01*3/1=0.03, 0.03*3/2=0.045, 0.04*3/3=0.04
    // Monotonicity backward: min(0.04, 0.04)=0.04, min(0.045, 0.04)=0.04, so: 0.03, 0.04, 0.04
    expect(tests[0]!.adjustedPValue).toBeCloseTo(0.03, 5);
    expect(tests[1]!.adjustedPValue).toBeCloseTo(0.04, 5);
    expect(tests[2]!.adjustedPValue).toBeCloseTo(0.04, 5);

    // All are below 0.05
    expect(tests[0]!.adjustedSignificant).toBe(true);
    expect(tests[1]!.adjustedSignificant).toBe(true);
    expect(tests[2]!.adjustedSignificant).toBe(true);
  });

  it("handles null p-values (skipped)", () => {
    const tests = [
      makeStatTest(null),
      makeStatTest(0.02),
      makeStatTest(0.04),
    ];
    benjaminiHochberg(tests);

    // Null p-value test should remain unchanged
    expect(tests[0]!.adjustedPValue).toBeNull();
    expect(tests[0]!.adjustedSignificant).toBe(false);

    // Only 2 non-null tests, m=2
    // Sorted: 0.02 (rank 1), 0.04 (rank 2)
    // adj: 0.02*2/1=0.04, 0.04*2/2=0.04
    expect(tests[1]!.adjustedPValue).toBeCloseTo(0.04, 5);
    expect(tests[2]!.adjustedPValue).toBeCloseTo(0.04, 5);
  });

  it("caps adjusted p-values at 1.0", () => {
    const tests = [
      makeStatTest(0.8),
      makeStatTest(0.9),
    ];
    benjaminiHochberg(tests);

    expect(tests[0]!.adjustedPValue).toBeLessThanOrEqual(1.0);
    expect(tests[1]!.adjustedPValue).toBeLessThanOrEqual(1.0);
  });

  it("sets significance flag correctly", () => {
    const tests = [
      makeStatTest(0.001),
      makeStatTest(0.5),
    ];
    benjaminiHochberg(tests);

    expect(tests[0]!.adjustedSignificant).toBe(true);
    expect(tests[1]!.adjustedSignificant).toBe(false);
  });
});

describe("computeStatisticalTests", () => {
  it("runs tests for all metrics with new fields initialized", () => {
    const baseline = Array.from({ length: 10 }, () => makeSession({ totalCostUsd: 0.10 }));
    const treatment = Array.from({ length: 10 }, () => makeSession({ totalCostUsd: 0.05 }));

    const tests = computeStatisticalTests(baseline, treatment);

    expect(tests["cost"]).toBeDefined();
    expect(tests["cost"]!.effectSizeLabel).toBeDefined();
    expect(tests["cost"]!.adjustedPValue).toBeNull();
    expect(tests["cost"]!.adjustedSignificant).toBe(false);
    expect(tests["passRate"]).toBeDefined();
    expect(tests["passRate"]!.testName).toBe("Fisher's exact");
    expect(tests["passRate"]!.adjustedPValue).toBeNull();
    expect(tests["passRate"]!.adjustedSignificant).toBe(false);
  });

  it("detects significant cost difference", () => {
    const baseline = Array.from({ length: 10 }, (_, i) => makeSession({ totalCostUsd: 0.10 + i * 0.01 }));
    const treatment = Array.from({ length: 10 }, (_, i) => makeSession({ totalCostUsd: 0.01 + i * 0.001 }));

    const tests = computeStatisticalTests(baseline, treatment);
    expect(tests["cost"]!.significant).toBe(true);
    expect(tests["cost"]!.pValue).toBeLessThan(0.05);
  });

  it("uses Wilcoxon signed-rank when sessions can be paired by taskId + repetition", () => {
    // Create 7 paired sessions with matching taskId and repetition
    const baseline = Array.from({ length: 7 }, (_, i) =>
      makeSession({
        taskId: "task-a",
        repetition: i + 1,
        totalCostUsd: 0.10 + i * 0.01,
        condition: "without-context",
      }),
    );
    const treatment = Array.from({ length: 7 }, (_, i) =>
      makeSession({
        taskId: "task-a",
        repetition: i + 1,
        totalCostUsd: 0.05 + i * 0.005,
        condition: "with-context",
      }),
    );

    const tests = computeStatisticalTests(baseline, treatment);

    // All continuous metrics should use Wilcoxon
    expect(tests["cost"]!.testName).toBe("Wilcoxon signed-rank");
    expect(tests["inputTokens"]!.testName).toBe("Wilcoxon signed-rank");
    expect(tests["outputTokens"]!.testName).toBe("Wilcoxon signed-rank");
    expect(tests["turns"]!.testName).toBe("Wilcoxon signed-rank");
    expect(tests["explorationCalls"]!.testName).toBe("Wilcoxon signed-rank");
    expect(tests["editingCalls"]!.testName).toBe("Wilcoxon signed-rank");
    expect(tests["duration"]!.testName).toBe("Wilcoxon signed-rank");

    // Pass rate should still use Fisher's exact
    expect(tests["passRate"]!.testName).toBe("Fisher's exact");
  });

  it("falls back to Mann-Whitney U when sessions cannot be paired (different taskIds)", () => {
    // Baseline sessions have different taskIds from treatment — no pairs can be formed
    const baseline = Array.from({ length: 7 }, (_, i) =>
      makeSession({
        taskId: `task-baseline-${i}`,
        repetition: 1,
        totalCostUsd: 0.10 + i * 0.01,
        condition: "without-context",
      }),
    );
    const treatment = Array.from({ length: 7 }, (_, i) =>
      makeSession({
        taskId: `task-treatment-${i}`,
        repetition: 1,
        totalCostUsd: 0.05 + i * 0.005,
        condition: "with-context",
      }),
    );

    const tests = computeStatisticalTests(baseline, treatment);

    // Should fall back to Mann-Whitney U since no pairs match
    expect(tests["cost"]!.testName).toBe("Mann-Whitney U");
    expect(tests["inputTokens"]!.testName).toBe("Mann-Whitney U");
    expect(tests["turns"]!.testName).toBe("Mann-Whitney U");
    expect(tests["duration"]!.testName).toBe("Mann-Whitney U");
  });

  it("falls back to Mann-Whitney U when fewer than 5 pairs can be matched", () => {
    // Only 4 sessions can be paired (below the threshold of 5)
    const baseline = [
      makeSession({ taskId: "task-a", repetition: 1, totalCostUsd: 0.10 }),
      makeSession({ taskId: "task-a", repetition: 2, totalCostUsd: 0.11 }),
      makeSession({ taskId: "task-a", repetition: 3, totalCostUsd: 0.12 }),
      makeSession({ taskId: "task-a", repetition: 4, totalCostUsd: 0.13 }),
      makeSession({ taskId: "task-b", repetition: 1, totalCostUsd: 0.14 }),
      makeSession({ taskId: "task-c", repetition: 1, totalCostUsd: 0.15 }),
    ];
    const treatment = [
      makeSession({ taskId: "task-a", repetition: 1, totalCostUsd: 0.05 }),
      makeSession({ taskId: "task-a", repetition: 2, totalCostUsd: 0.06 }),
      makeSession({ taskId: "task-a", repetition: 3, totalCostUsd: 0.07 }),
      makeSession({ taskId: "task-a", repetition: 4, totalCostUsd: 0.08 }),
      makeSession({ taskId: "task-d", repetition: 1, totalCostUsd: 0.09 }),
      makeSession({ taskId: "task-e", repetition: 1, totalCostUsd: 0.10 }),
    ];

    const tests = computeStatisticalTests(baseline, treatment);

    // Only 4 pairs match (task-a reps 1-4), below threshold of 5
    expect(tests["cost"]!.testName).toBe("Mann-Whitney U");
  });

  it("uses Wilcoxon when sessions span multiple tasks but enough pairs exist", () => {
    // Simulate a summary-level comparison with sessions from multiple tasks
    const baseline = [
      makeSession({ taskId: "task-a", repetition: 1, totalCostUsd: 0.10 }),
      makeSession({ taskId: "task-a", repetition: 2, totalCostUsd: 0.11 }),
      makeSession({ taskId: "task-b", repetition: 1, totalCostUsd: 0.12 }),
      makeSession({ taskId: "task-b", repetition: 2, totalCostUsd: 0.13 }),
      makeSession({ taskId: "task-c", repetition: 1, totalCostUsd: 0.14 }),
    ];
    const treatment = [
      makeSession({ taskId: "task-a", repetition: 1, totalCostUsd: 0.05 }),
      makeSession({ taskId: "task-a", repetition: 2, totalCostUsd: 0.06 }),
      makeSession({ taskId: "task-b", repetition: 1, totalCostUsd: 0.07 }),
      makeSession({ taskId: "task-b", repetition: 2, totalCostUsd: 0.08 }),
      makeSession({ taskId: "task-c", repetition: 1, totalCostUsd: 0.09 }),
    ];

    const tests = computeStatisticalTests(baseline, treatment);

    // 5 pairs match across tasks — should use Wilcoxon
    expect(tests["cost"]!.testName).toBe("Wilcoxon signed-rank");
  });

  it("still computes effect size (Cliff's delta) even when using Wilcoxon", () => {
    const baseline = Array.from({ length: 7 }, (_, i) =>
      makeSession({
        taskId: "task-a",
        repetition: i + 1,
        totalCostUsd: 0.10 + i * 0.01,
      }),
    );
    const treatment = Array.from({ length: 7 }, (_, i) =>
      makeSession({
        taskId: "task-a",
        repetition: i + 1,
        totalCostUsd: 0.01 + i * 0.001,
      }),
    );

    const tests = computeStatisticalTests(baseline, treatment);

    expect(tests["cost"]!.testName).toBe("Wilcoxon signed-rank");
    expect(tests["cost"]!.effectSize).not.toBeNull();
    expect(tests["cost"]!.effectSizeLabel).not.toBeNull();
  });
});

import type {
  SessionMetrics,
  AggregatedMetrics,
  MetricDeltas,
  ConfidenceInterval,
  StatisticalTest,
} from "./types.js";

// ── Core statistics ──

/** Return the median of a numeric array. Returns 0 for empty arrays. */
export function medianOf(arr: number[]): number {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/**
 * Interquartile range using linear interpolation (R Type 7 / NumPy default).
 * Returns 0 for fewer than 2 samples.
 */
export function iqrOf(arr: number[]): number {
  if (arr.length < 2) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return percentile(s, 0.75) - percentile(s, 0.25);
}

/** Compute percentile from a pre-sorted array using linear interpolation. */
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0]!;
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sorted[lo]! * (1 - frac) + sorted[hi]! * frac;
}

// ── Statistical tests ──

/** Binomial coefficient C(n, k) */
function binomialCoeff(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  if (k > n - k) k = n - k;
  let result = 1;
  for (let i = 0; i < k; i++) {
    result = (result * (n - i)) / (i + 1);
  }
  return Math.round(result);
}

/** Enumerate all C(n, k) subsets of indices [0..n-1], calling callback with each subset. */
function forEachCombination(
  n: number,
  k: number,
  callback: (indices: number[]) => void,
): void {
  const indices = Array.from({ length: k }, (_, i) => i);
  // eslint-disable-next-line no-constant-condition
  while (true) {
    callback(indices);
    // Find rightmost index that can be incremented
    let i = k - 1;
    while (i >= 0 && indices[i] === n - k + i) i--;
    if (i < 0) break;
    indices[i]!++;
    for (let j = i + 1; j < k; j++) {
      indices[j] = indices[j - 1]! + 1;
    }
  }
}

/**
 * Exact Mann-Whitney U p-value by enumerating all C(n1+n2, n1) subsets.
 * Returns two-tailed p-value: fraction of permutations where U ≤ observed.
 */
function mannWhitneyExact(
  ranks: number[],
  n1: number,
  n2: number,
  observedU: number,
): number {
  const total = binomialCoeff(n1 + n2, n1);
  let count = 0;

  forEachCombination(n1 + n2, n1, (indices) => {
    let r1 = 0;
    for (const idx of indices) r1 += ranks[idx]!;
    const u1 = r1 - (n1 * (n1 + 1)) / 2;
    const u2 = n1 * n2 - u1;
    const u = Math.min(u1, u2);
    if (u <= observedU) count++;
  });

  return count / total;
}

/**
 * Mann-Whitney U test for two independent samples.
 * Uses exact permutation p-value for small samples (n1 < 8 or n2 < 8),
 * normal approximation otherwise.
 */
export function mannWhitneyU(
  a: number[],
  b: number[],
): { u: number; pValue: number } {
  if (a.length === 0 || b.length === 0) {
    return { u: 0, pValue: 1 };
  }

  const n1 = a.length;
  const n2 = b.length;

  // Pool and rank
  const pool = [
    ...a.map((v) => ({ v, group: 0 })),
    ...b.map((v) => ({ v, group: 1 })),
  ].sort((x, y) => x.v - y.v);

  // Assign average ranks for ties
  const ranks = new Array<number>(pool.length);
  let i = 0;
  while (i < pool.length) {
    let j = i;
    while (j < pool.length && pool[j]!.v === pool[i]!.v) j++;
    const avgRank = (i + j + 1) / 2; // 1-based average
    for (let k = i; k < j; k++) ranks[k] = avgRank;
    i = j;
  }

  // Sum of ranks for group a
  let r1 = 0;
  for (let k = 0; k < pool.length; k++) {
    if (pool[k]!.group === 0) r1 += ranks[k]!;
  }

  const u1 = r1 - (n1 * (n1 + 1)) / 2;
  const u2 = n1 * n2 - u1;
  const u = Math.min(u1, u2);

  // Use exact test for small samples
  if (n1 < 8 || n2 < 8) {
    const pValue = mannWhitneyExact(ranks, n1, n2, u);
    return { u, pValue };
  }

  // Normal approximation for larger samples
  const mu = (n1 * n2) / 2;
  const sigma = Math.sqrt((n1 * n2 * (n1 + n2 + 1)) / 12);
  if (sigma === 0) return { u, pValue: 1 };

  const z = Math.abs((u - mu) / sigma);
  // Two-tailed p-value from standard normal
  const pValue = 2 * (1 - normalCDF(z));

  return { u, pValue };
}

/**
 * Wilcoxon signed-rank test for paired samples.
 * Requires arrays of equal length. Pairs with zero difference are excluded.
 *
 * Used by computeStatisticalTests for paired comparisons when sessions can be
 * matched by taskId + repetition (>= 5 pairs). Falls back to Mann-Whitney U otherwise.
 */
export function wilcoxonSignedRank(
  a: number[],
  b: number[],
): { w: number; pValue: number } {
  if (a.length !== b.length || a.length === 0) {
    return { w: 0, pValue: 1 };
  }

  // Compute differences, exclude zeros
  const diffs: { abs: number; sign: number }[] = [];
  for (let i = 0; i < a.length; i++) {
    const d = a[i]! - b[i]!;
    if (d !== 0) diffs.push({ abs: Math.abs(d), sign: d > 0 ? 1 : -1 });
  }

  if (diffs.length === 0) return { w: 0, pValue: 1 };

  // Rank absolute differences
  diffs.sort((x, y) => x.abs - y.abs);
  const ranks = new Array<number>(diffs.length);
  let i = 0;
  while (i < diffs.length) {
    let j = i;
    while (j < diffs.length && diffs[j]!.abs === diffs[i]!.abs) j++;
    const avgRank = (i + j + 1) / 2;
    for (let k = i; k < j; k++) ranks[k] = avgRank;
    i = j;
  }

  // Sum of signed ranks
  let wPlus = 0;
  let wMinus = 0;
  for (let k = 0; k < diffs.length; k++) {
    if (diffs[k]!.sign > 0) wPlus += ranks[k]!;
    else wMinus += ranks[k]!;
  }

  const w = Math.min(wPlus, wMinus);
  const n = diffs.length;

  // Normal approximation
  const mu = (n * (n + 1)) / 4;
  const sigma = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24);
  if (sigma === 0) return { w, pValue: 1 };

  const z = Math.abs((w - mu) / sigma);
  const pValue = 2 * (1 - normalCDF(z));

  return { w, pValue };
}

/**
 * BCa bootstrap confidence interval for the median.
 * Resamples with replacement to estimate the CI.
 */
export function bootstrapCI(
  arr: number[],
  level = 0.95,
  nResamples = 10_000,
): ConfidenceInterval | null {
  if (arr.length < 5) return null;

  const observed = medianOf(arr);
  const medians: number[] = [];

  // Deterministic seed for reproducibility
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  for (let i = 0; i < nResamples; i++) {
    const sample = Array.from({ length: arr.length }, () => {
      const idx = Math.floor(rand() * arr.length);
      return arr[idx]!;
    });
    medians.push(medianOf(sample));
  }

  medians.sort((a, b) => a - b);

  const alpha = (1 - level) / 2;

  // For small samples (n < 10), use percentile bootstrap (skip BCa correction)
  if (arr.length < 10) {
    const lowerIdx = Math.max(0, Math.floor(alpha * nResamples));
    const upperIdx = Math.min(nResamples - 1, Math.floor((1 - alpha) * nResamples));
    return {
      lower: medians[lowerIdx]!,
      upper: medians[upperIdx]!,
      level,
    };
  }

  // BCa bootstrap for n >= 10
  // Bias correction
  const belowObserved = medians.filter((m) => m < observed).length;
  const z0 = normalQuantile(belowObserved / nResamples);

  // Acceleration (jackknife estimate)
  const jackknifeMeans: number[] = [];
  for (let i = 0; i < arr.length; i++) {
    const subset = [...arr.slice(0, i), ...arr.slice(i + 1)];
    jackknifeMeans.push(medianOf(subset));
  }
  const jMean = jackknifeMeans.reduce((s, v) => s + v, 0) / jackknifeMeans.length;
  const num = jackknifeMeans.reduce((s, v) => s + Math.pow(jMean - v, 3), 0);
  const den = jackknifeMeans.reduce((s, v) => s + Math.pow(jMean - v, 2), 0);
  const a = den === 0 ? 0 : num / (6 * Math.pow(den, 1.5));

  const zAlpha = normalQuantile(alpha);
  const zUpper = normalQuantile(1 - alpha);

  const adjLower = normalCDF(z0 + (z0 + zAlpha) / (1 - a * (z0 + zAlpha)));
  const adjUpper = normalCDF(z0 + (z0 + zUpper) / (1 - a * (z0 + zUpper)));

  const lowerIdx = Math.max(0, Math.floor(adjLower * nResamples));
  const upperIdx = Math.min(nResamples - 1, Math.floor(adjUpper * nResamples));

  return {
    lower: medians[lowerIdx]!,
    upper: medians[upperIdx]!,
    level,
  };
}

/**
 * Cliff's delta effect size for two independent samples.
 * Returns value in [-1, 1] and interpretation label.
 */
export function cliffsDelta(
  a: number[],
  b: number[],
): { delta: number; label: string } {
  if (a.length === 0 || b.length === 0) {
    return { delta: 0, label: "negligible" };
  }

  let dominance = 0;
  for (const x of a) {
    for (const y of b) {
      if (x > y) dominance++;
      else if (x < y) dominance--;
    }
  }

  const delta = dominance / (a.length * b.length);
  const absDelta = Math.abs(delta);

  let label: string;
  if (absDelta < 0.147) label = "negligible";
  else if (absDelta < 0.33) label = "small";
  else if (absDelta < 0.474) label = "medium";
  else label = "large";

  return { delta, label };
}

/**
 * Fisher's exact test for 2x2 contingency table (pass/fail x with/without context).
 * Uses one-tailed test for improvement.
 */
export function fisherExact(
  passA: number,
  totalA: number,
  passB: number,
  totalB: number,
): { pValue: number } {
  const failA = totalA - passA;
  const failB = totalB - passB;
  const n = totalA + totalB;
  const totalPass = passA + passB;
  const totalFail = failA + failB;

  // Hypergeometric probability
  const pObserved = hypergeometricPMF(passA, totalA, totalPass, n);

  // Two-tailed: sum probabilities <= observed
  let pValue = 0;
  const minK = Math.max(0, totalPass - totalB);
  const maxK = Math.min(totalA, totalPass);

  for (let k = minK; k <= maxK; k++) {
    const p = hypergeometricPMF(k, totalA, totalPass, n);
    if (p <= pObserved + 1e-10) pValue += p;
  }

  return { pValue: Math.min(1, pValue) };
}

// ── Math helpers ──

function normalCDF(z: number): number {
  // Abramowitz & Stegun approximation
  if (z < -8) return 0;
  if (z > 8) return 1;
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327; // 1/sqrt(2*pi)
  const p =
    d *
    Math.exp((-z * z) / 2) *
    (t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))));
  return z > 0 ? 1 - p : p;
}

function normalQuantile(p: number): number {
  // Rational approximation (Abramowitz & Stegun 26.2.23)
  if (p <= 0) return -8;
  if (p >= 1) return 8;
  if (p === 0.5) return 0;

  const sign = p < 0.5 ? -1 : 1;
  const pp = p < 0.5 ? p : 1 - p;
  const t = Math.sqrt(-2 * Math.log(pp));

  const c0 = 2.515517;
  const c1 = 0.802853;
  const c2 = 0.010328;
  const d1 = 1.432788;
  const d2 = 0.189269;
  const d3 = 0.001308;

  return sign * (t - (c0 + c1 * t + c2 * t * t) / (1 + d1 * t + d2 * t * t + d3 * t * t * t));
}

function logFactorial(n: number): number {
  if (n <= 1) return 0;
  let result = 0;
  for (let i = 2; i <= n; i++) result += Math.log(i);
  return result;
}

function hypergeometricPMF(k: number, n1: number, K: number, N: number): number {
  const n2 = N - n1;
  const logP =
    logFactorial(K) - logFactorial(k) - logFactorial(K - k) +
    logFactorial(N - K) - logFactorial(n1 - k) - logFactorial(n2 - K + k) -
    (logFactorial(N) - logFactorial(n1) - logFactorial(n2));
  return Math.exp(logP);
}

// ── Multiple comparison correction ──

/**
 * Benjamini-Hochberg procedure for controlling the false discovery rate.
 * Mutates the StatisticalTest objects in place, setting adjustedPValue and adjustedSignificant.
 */
export function benjaminiHochberg(allTests: StatisticalTest[], alpha = 0.05): void {
  // Collect tests with non-null p-values
  const withP = allTests.filter((t) => t.pValue != null);
  if (withP.length === 0) return;

  const m = withP.length;

  // Sort by p-value ascending
  const sorted = withP
    .map((t, i) => ({ test: t, origIdx: i, p: t.pValue! }))
    .sort((a, b) => a.p - b.p);

  // Compute adjusted p-values: adj[i] = p[i] * m / rank
  const adjP = sorted.map((s, i) => s.p * m / (i + 1));

  // Enforce monotonicity backward (right to left)
  for (let i = adjP.length - 2; i >= 0; i--) {
    adjP[i] = Math.min(adjP[i]!, adjP[i + 1]!);
  }

  // Cap at 1.0 and write back
  for (let i = 0; i < sorted.length; i++) {
    const adj = Math.min(1.0, adjP[i]!);
    sorted[i]!.test.adjustedPValue = adj;
    sorted[i]!.test.adjustedSignificant = adj < alpha;
  }
}

// ── Aggregation ──

export function aggregateMetrics(sessions: SessionMetrics[]): AggregatedMetrics {
  if (sessions.length === 0) return emptyAggregatedMetrics();

  const inputTokens = sessions.map((s) => s.totalTokens.inputTokens);
  const outputTokens = sessions.map((s) => s.totalTokens.outputTokens);
  const costs = sessions.map((s) => s.totalCostUsd);
  const turns = sessions.map((s) => s.turns);
  const exploration = sessions.map((s) => s.explorationCalls);
  const editing = sessions.map((s) => s.editingCalls);
  const execution = sessions.map((s) => s.executionCalls);
  const firstEdits = sessions
    .map((s) => s.firstEditTurn)
    .filter((t): t is number => t !== null);
  const durations = sessions.map((s) => s.totalDurationMs);
  const uniqueFiles = sessions.map((s) => s.uniqueFilesRead);
  const filesNotEdited = sessions.map((s) => s.filesReadButNeverEdited);
  const redundant = sessions.map((s) => s.redundantFileReads);
  const cacheRates = sessions.map((s) => s.cacheHitRate);
  const wasted = sessions.map((s) => s.wastedTurns);
  const turnsAfterEdit = sessions.map((s) => s.turnsAfterLastEdit);
  const scores = sessions.map((s) => s.evaluation.score);
  const passCount = sessions.filter((s) => s.evaluation.passed).length;

  return {
    sampleSize: sessions.length,

    medianInputTokens: medianOf(inputTokens),
    medianOutputTokens: medianOf(outputTokens),
    medianTotalCost: medianOf(costs),
    medianTurns: medianOf(turns),
    medianExplorationCalls: medianOf(exploration),
    medianEditingCalls: medianOf(editing),
    medianExecutionCalls: medianOf(execution),
    medianFirstEditTurn: firstEdits.length > 0 ? medianOf(firstEdits) : null,
    medianDurationMs: medianOf(durations),
    medianUniqueFilesRead: medianOf(uniqueFiles),
    medianFilesReadButNeverEdited: medianOf(filesNotEdited),
    medianRedundantFileReads: medianOf(redundant),
    medianCacheHitRate: medianOf(cacheRates),
    medianScore: medianOf(scores),
    medianWastedTurns: medianOf(wasted),
    medianTurnsAfterLastEdit: medianOf(turnsAfterEdit),
    passRate: passCount / sessions.length,

    iqrInputTokens: iqrOf(inputTokens),
    iqrOutputTokens: iqrOf(outputTokens),
    iqrTotalCost: iqrOf(costs),
    iqrTurns: iqrOf(turns),
    iqrExplorationCalls: iqrOf(exploration),
    iqrEditingCalls: iqrOf(editing),
    iqrDurationMs: iqrOf(durations),
    iqrCacheHitRate: iqrOf(cacheRates),

    ciCost: bootstrapCI(costs),
    ciTurns: bootstrapCI(turns),
    ciDuration: bootstrapCI(durations),
    ciInputTokens: bootstrapCI(inputTokens),
  };
}

export function computeDeltas(
  baseline: AggregatedMetrics,
  treatment: AggregatedMetrics,
): MetricDeltas {
  const relativeDelta = (base: number, treat: number): number | null =>
    base === 0 ? (treat === 0 ? 0 : null) : (treat - base) / base;

  const tests: Record<string, StatisticalTest> = {};

  return {
    inputTokensDelta: relativeDelta(baseline.medianInputTokens, treatment.medianInputTokens),
    outputTokensDelta: relativeDelta(baseline.medianOutputTokens, treatment.medianOutputTokens),
    costDelta: relativeDelta(baseline.medianTotalCost, treatment.medianTotalCost),
    turnsDelta: relativeDelta(baseline.medianTurns, treatment.medianTurns),
    explorationCallsDelta: relativeDelta(
      baseline.medianExplorationCalls,
      treatment.medianExplorationCalls,
    ),
    editingCallsDelta: relativeDelta(baseline.medianEditingCalls, treatment.medianEditingCalls),
    durationDelta: relativeDelta(baseline.medianDurationMs, treatment.medianDurationMs),
    uniqueFilesReadDelta: relativeDelta(baseline.medianUniqueFilesRead, treatment.medianUniqueFilesRead),
    filesReadButNeverEditedDelta: relativeDelta(baseline.medianFilesReadButNeverEdited, treatment.medianFilesReadButNeverEdited),
    redundantFileReadsDelta: relativeDelta(baseline.medianRedundantFileReads, treatment.medianRedundantFileReads),
    // Absolute deltas for rates (bounded [0,1])
    cacheHitRateDelta: treatment.medianCacheHitRate - baseline.medianCacheHitRate,
    passRateDelta: treatment.passRate - baseline.passRate,
    scoreDelta: treatment.medianScore - baseline.medianScore,

    tests,
  };
}

/**
 * Build paired arrays by matching baseline and treatment sessions on taskId + repetition.
 * Returns arrays of equal length where pairedBaseline[i] and pairedTreatment[i] share
 * the same taskId and repetition number.
 */
function matchPairs(
  baselineSessions: SessionMetrics[],
  treatmentSessions: SessionMetrics[],
): { pairedBaseline: SessionMetrics[]; pairedTreatment: SessionMetrics[] } {
  const treatmentMap = new Map<string, SessionMetrics>();
  for (const s of treatmentSessions) {
    treatmentMap.set(`${s.taskId}:${s.repetition}`, s);
  }

  const pairedBaseline: SessionMetrics[] = [];
  const pairedTreatment: SessionMetrics[] = [];

  for (const bs of baselineSessions) {
    const key = `${bs.taskId}:${bs.repetition}`;
    const ts = treatmentMap.get(key);
    if (ts) {
      pairedBaseline.push(bs);
      pairedTreatment.push(ts);
    }
  }

  return { pairedBaseline, pairedTreatment };
}

/** Minimum number of matched pairs required to use Wilcoxon signed-rank test. */
const MIN_PAIRS_FOR_WILCOXON = 5;

/**
 * Run statistical tests on raw session data for a paired comparison.
 * Call this with the raw session arrays, not aggregated metrics.
 *
 * When sessions can be matched by taskId + repetition (>= 5 pairs),
 * uses Wilcoxon signed-rank (paired test). Falls back to Mann-Whitney U
 * (unpaired test) when fewer than 5 pairs can be matched.
 */
export function computeStatisticalTests(
  baselineSessions: SessionMetrics[],
  treatmentSessions: SessionMetrics[],
): Record<string, StatisticalTest> {
  const tests: Record<string, StatisticalTest> = {};

  const metrics: { name: string; extract: (s: SessionMetrics) => number }[] = [
    { name: "cost", extract: (s) => s.totalCostUsd },
    { name: "inputTokens", extract: (s) => s.totalTokens.inputTokens },
    { name: "outputTokens", extract: (s) => s.totalTokens.outputTokens },
    { name: "turns", extract: (s) => s.turns },
    { name: "explorationCalls", extract: (s) => s.explorationCalls },
    { name: "editingCalls", extract: (s) => s.editingCalls },
    { name: "duration", extract: (s) => s.totalDurationMs },
  ];

  // Attempt to pair sessions by taskId + repetition
  const { pairedBaseline, pairedTreatment } = matchPairs(baselineSessions, treatmentSessions);
  const usePaired = pairedBaseline.length >= MIN_PAIRS_FOR_WILCOXON;

  const baseVals = (fn: (s: SessionMetrics) => number) => baselineSessions.map(fn);
  const treatVals = (fn: (s: SessionMetrics) => number) => treatmentSessions.map(fn);
  const pairedBaseVals = (fn: (s: SessionMetrics) => number) => pairedBaseline.map(fn);
  const pairedTreatVals = (fn: (s: SessionMetrics) => number) => pairedTreatment.map(fn);

  for (const m of metrics) {
    const bv = baseVals(m.extract);
    const tv = treatVals(m.extract);
    const cd = cliffsDelta(bv, tv);

    if (usePaired) {
      const pbv = pairedBaseVals(m.extract);
      const ptv = pairedTreatVals(m.extract);
      const wsr = wilcoxonSignedRank(pbv, ptv);

      tests[m.name] = {
        pValue: wsr.pValue,
        testName: "Wilcoxon signed-rank",
        significant: wsr.pValue < 0.05,
        effectSize: cd.delta,
        effectSizeLabel: cd.label,
        adjustedPValue: null,
        adjustedSignificant: false,
      };
    } else {
      const mwu = mannWhitneyU(bv, tv);

      tests[m.name] = {
        pValue: mwu.pValue,
        testName: "Mann-Whitney U",
        significant: mwu.pValue < 0.05,
        effectSize: cd.delta,
        effectSizeLabel: cd.label,
        adjustedPValue: null,
        adjustedSignificant: false,
      };
    }
  }

  // Pass rate: Fisher's exact test (binary outcome, not suited for paired test)
  const basePass = baselineSessions.filter((s) => s.evaluation.passed).length;
  const treatPass = treatmentSessions.filter((s) => s.evaluation.passed).length;
  const fisher = fisherExact(
    basePass, baselineSessions.length,
    treatPass, treatmentSessions.length,
  );
  tests["passRate"] = {
    pValue: fisher.pValue,
    testName: "Fisher's exact",
    significant: fisher.pValue < 0.05,
    effectSize: null,
    effectSizeLabel: null,
    adjustedPValue: null,
    adjustedSignificant: false,
  };

  return tests;
}

export function emptyAggregatedMetrics(): AggregatedMetrics {
  return {
    sampleSize: 0,
    medianInputTokens: 0,
    medianOutputTokens: 0,
    medianTotalCost: 0,
    medianTurns: 0,
    medianExplorationCalls: 0,
    medianEditingCalls: 0,
    medianExecutionCalls: 0,
    medianFirstEditTurn: null,
    medianDurationMs: 0,
    medianUniqueFilesRead: 0,
    medianFilesReadButNeverEdited: 0,
    medianRedundantFileReads: 0,
    medianCacheHitRate: 0,
    medianScore: 0,
    medianWastedTurns: 0,
    medianTurnsAfterLastEdit: 0,
    passRate: 0,
    iqrInputTokens: 0,
    iqrOutputTokens: 0,
    iqrTotalCost: 0,
    iqrTurns: 0,
    iqrExplorationCalls: 0,
    iqrEditingCalls: 0,
    iqrDurationMs: 0,
    iqrCacheHitRate: 0,
    ciCost: null,
    ciTurns: null,
    ciDuration: null,
    ciInputTokens: null,
  };
}

export function emptyDeltas(): MetricDeltas {
  return {
    inputTokensDelta: 0,
    outputTokensDelta: 0,
    costDelta: 0,
    turnsDelta: 0,
    explorationCallsDelta: 0,
    editingCallsDelta: 0,
    durationDelta: 0,
    uniqueFilesReadDelta: 0,
    filesReadButNeverEditedDelta: 0,
    redundantFileReadsDelta: 0,
    cacheHitRateDelta: 0,
    passRateDelta: 0,
    scoreDelta: 0,
    tests: {},
  };
}

import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type {
  BenchmarkReport,
  ComparisonRow,
  AggregatedMetrics,
  MetricDeltas,
  StratifiedComparison,
  SummaryComparison,
  ConfidenceInterval,
  Condition,
} from "./types.js";

function reportBasename(report: BenchmarkReport): string {
  const version = report.clarteVersion.replace(/[^a-zA-Z0-9._-]/g, "");
  const date = report.timestamp.slice(0, 10);
  return `benchmark-v${version}-${date}`;
}

export async function writeJsonReport(
  report: BenchmarkReport,
  outputDir: string,
): Promise<string> {
  await mkdir(outputDir, { recursive: true });
  const filename = `${reportBasename(report)}.json`;
  const filepath = join(outputDir, filename);

  const serializable = JSON.parse(
    JSON.stringify(report, (_key, value) =>
      value instanceof Map ? Object.fromEntries(value) : value,
    ),
  );

  await writeFile(filepath, JSON.stringify(serializable, null, 2), "utf-8");
  return filepath;
}

export async function writeMarkdownReport(
  report: BenchmarkReport,
  outputDir: string,
): Promise<string> {
  await mkdir(outputDir, { recursive: true });
  const filename = `${reportBasename(report)}.md`;
  const filepath = join(outputDir, filename);

  const lines: string[] = [];

  lines.push("# Benchmark Report");
  lines.push("");
  lines.push(`**Date:** ${report.timestamp}`);
  lines.push(`**Clarte:** ${report.clarteVersion} (${report.gitSha})`);
  lines.push(`**Model:** ${report.config.model}`);
  lines.push(`**Repetitions:** ${report.config.repetitions} (${report.config.warmupReps} warmup)`);
  lines.push(`**Max turns:** ${report.config.maxTurns}`);
  if (report.config.seed !== null) {
    lines.push(`**Seed:** ${report.config.seed}`);
  }
  if (report.skippedSessions > 0) {
    lines.push(`**Skipped sessions:** ${report.skippedSessions}`);
  }
  lines.push("");

  // System metadata
  const sm = report.systemMetadata;
  lines.push(`**System:** Node ${sm.nodeVersion} | ${sm.platform}/${sm.arch} | ${sm.cpus} CPUs | ${sm.memoryGb} GB RAM`);
  lines.push("");

  // Summary
  lines.push("## Summary");
  lines.push("");
  lines.push(renderSummaryTables(report.summary));
  lines.push("");

  // Per-task results
  if (report.comparisons.length > 0) {
    lines.push("## Per-Task Comparisons");
    lines.push("");
    lines.push(renderComparisonTable(report.comparisons));
    lines.push("");

    // Stratified by difficulty
    if (report.byDifficulty.length > 1) {
      lines.push("## By Difficulty");
      lines.push("");
      lines.push(renderStratifiedTable(report.byDifficulty));
      lines.push("");
    }

    // Stratified by category
    if (report.byCategory.length > 1) {
      lines.push("## By Category");
      lines.push("");
      lines.push(renderStratifiedTable(report.byCategory));
      lines.push("");
    }
  }

  // Session details
  lines.push("## Session Details");
  lines.push("");
  lines.push("| Task | Condition | Rep | Tokens (in/out) | Cache Hit | Cost | Duration | Turns | Explore | Edit | Exec | Score | Pass |");
  lines.push("|------|-----------|-----|-----------------|-----------|------|----------|-------|---------|------|------|-------|------|");

  for (const s of report.sessions) {
    lines.push(
      `| ${s.taskId} | ${s.condition} | ${s.repetition} | ${s.totalTokens.inputTokens}/${s.totalTokens.outputTokens} | ${(s.cacheHitRate * 100).toFixed(0)}% | $${s.totalCostUsd.toFixed(4)} | ${fmtDuration(s.totalDurationMs)} | ${s.turns} | ${s.explorationCalls} | ${s.editingCalls} | ${s.executionCalls} | ${s.evaluation.score.toFixed(2)} | ${s.evaluation.passed ? "PASS" : "FAIL"} |`,
    );
  }
  lines.push("");

  await writeFile(filepath, lines.join("\n"), "utf-8");
  return filepath;
}

function conditionLabel(c: Condition): string {
  switch (c) {
    case "with-context": return "With Context";
    case "without-context": return "Without Context";
    case "placebo-random": return "Placebo (Random)";
    case "placebo-minimal": return "Placebo (Minimal)";
  }
}

function renderSummaryTables(summaries: SummaryComparison[]): string {
  if (summaries.length === 0) return "*No comparison data available.*";
  return summaries.map((s) => renderSummaryTable(s)).join("\n\n");
}

function renderSummaryTable(summary: SummaryComparison): string {
  const { baseline: wo, treatment: wc, deltas: d } = summary;
  const lines: string[] = [];
  const tests = d.tests;
  const lowN = wo.sampleSize < 10 || wc.sampleSize < 10;
  const minN = Math.min(wo.sampleSize, wc.sampleSize);

  const baseLabel = conditionLabel(summary.baselineCondition);
  const treatLabel = conditionLabel(summary.treatmentCondition);

  lines.push(`### ${treatLabel} vs. ${baseLabel}`);
  lines.push("");
  lines.push(`| Metric | ${baseLabel} | ${treatLabel} | Delta | 95% CI | p-value | p-adj | Effect |`);
  lines.push("|--------|----------------|--------------|-------|--------|---------|-------|--------|");

  const fmtP = (t: { pValue: number | null; adjustedPValue: number | null } | undefined): { pStr: string; pAdjStr: string } => {
    if (minN < 10) return { pStr: "n<10", pAdjStr: "n<10" };
    const pStr = t?.pValue != null ? (t.pValue < 0.001 ? "<0.001" : t.pValue.toFixed(3)) : "—";
    const pAdjStr = t?.adjustedPValue != null ? (t.adjustedPValue < 0.001 ? "<0.001" : t.adjustedPValue.toFixed(3)) : "—";
    return { pStr, pAdjStr };
  };

  const row = (
    name: string,
    woVal: string,
    wcVal: string,
    delta: number | null,
    ci: ConfidenceInterval | null,
    testName?: string,
  ) => {
    const t = testName ? tests[testName] : undefined;
    const { pStr, pAdjStr } = fmtP(t);
    const effStr = t?.effectSizeLabel ?? "—";
    const sigMarker = minN >= 10 && t?.adjustedSignificant ? " *" : "";
    lines.push(
      `| ${name} | ${woVal} | ${wcVal} | ${fmtDelta(delta)}${sigMarker} | ${fmtCI(ci, lowN)} | ${pStr} | ${pAdjStr} | ${effStr} |`,
    );
  };

  row("Input tokens (median)", String(wo.medianInputTokens), String(wc.medianInputTokens), d.inputTokensDelta, wo.ciInputTokens, "inputTokens");
  row("Output tokens (median)", String(wo.medianOutputTokens), String(wc.medianOutputTokens), d.outputTokensDelta, null, "outputTokens");
  row("Cost (median)", `$${wo.medianTotalCost.toFixed(4)}`, `$${wc.medianTotalCost.toFixed(4)}`, d.costDelta, wo.ciCost, "cost");
  row("Turns (median)", String(wo.medianTurns), String(wc.medianTurns), d.turnsDelta, wo.ciTurns, "turns");
  row("Exploration calls (median)", String(wo.medianExplorationCalls), String(wc.medianExplorationCalls), d.explorationCallsDelta, null, "explorationCalls");
  row("Editing calls (median)", String(wo.medianEditingCalls), String(wc.medianEditingCalls), d.editingCallsDelta, null, "editingCalls");

  lines.push(
    `| Cache hit rate (median) | ${(wo.medianCacheHitRate * 100).toFixed(0)}% | ${(wc.medianCacheHitRate * 100).toFixed(0)}% | ${fmtAbsDelta(d.cacheHitRateDelta)} | — | — | — | — |`,
  );
  const durTest = tests["duration"];
  const { pStr: durPStr, pAdjStr: durPAdjStr } = fmtP(durTest);
  const durSig = minN >= 10 && durTest?.adjustedSignificant ? " *" : "";
  lines.push(
    `| Duration (median) | ${fmtDuration(wo.medianDurationMs)} | ${fmtDuration(wc.medianDurationMs)} | ${fmtDelta(d.durationDelta)}${durSig} | ${fmtCIDuration(wo.ciDuration)} | ${durPStr} | ${durPAdjStr} | ${durTest?.effectSizeLabel ?? "—"} |`,
  );
  const prTest = tests["passRate"];
  const { pStr: prPStr, pAdjStr: prPAdjStr } = fmtP(prTest);
  lines.push(
    `| Pass rate | ${(wo.passRate * 100).toFixed(0)}% | ${(wc.passRate * 100).toFixed(0)}% | ${fmtAbsDelta(d.passRateDelta)} | — | ${prPStr} | ${prPAdjStr} | — |`,
  );
  lines.push(
    `| Median score | ${wo.medianScore.toFixed(2)} | ${wc.medianScore.toFixed(2)} | ${fmtAbsDelta(d.scoreDelta)} | — | — | — | — |`,
  );

  // Sample size
  lines.push("");
  lines.push(`**Sample size:** N=${wo.sampleSize} (${baseLabel.toLowerCase()}) / N=${wc.sampleSize} (${treatLabel.toLowerCase()})`);

  // IQR section
  if (wo.iqrInputTokens > 0 || wc.iqrInputTokens > 0) {
    lines.push("");
    lines.push("**IQR (interquartile range):**");
    lines.push("");
    lines.push(`| Metric | ${baseLabel} | ${treatLabel} |`);
    lines.push("|--------|----------------|--------------|");
    lines.push(`| Input tokens | ${wo.iqrInputTokens.toFixed(0)} | ${wc.iqrInputTokens.toFixed(0)} |`);
    lines.push(`| Output tokens | ${wo.iqrOutputTokens.toFixed(0)} | ${wc.iqrOutputTokens.toFixed(0)} |`);
    lines.push(`| Cost | $${wo.iqrTotalCost.toFixed(4)} | $${wc.iqrTotalCost.toFixed(4)} |`);
    lines.push(`| Turns | ${wo.iqrTurns.toFixed(1)} | ${wc.iqrTurns.toFixed(1)} |`);
    lines.push(`| Duration | ${wo.iqrDurationMs.toFixed(0)}ms | ${wc.iqrDurationMs.toFixed(0)}ms |`);
    lines.push(`| Cache hit rate | ${(wo.iqrCacheHitRate * 100).toFixed(1)}% | ${(wc.iqrCacheHitRate * 100).toFixed(1)}% |`);
  }

  if (lowN) {
    lines.push("");
    lines.push("† CIs use percentile bootstrap (n < 10); coverage may be below nominal 95%.");
    lines.push("");
    lines.push("p-values suppressed for n < 10. Effect sizes (Cliff's delta) are reported regardless of sample size.");
  }

  return lines.join("\n");
}

function renderComparisonTable(rows: ComparisonRow[]): string {
  const lines: string[] = [];

  lines.push(
    "| Task | Condition | Difficulty | Cost (base) | Cost (treat) | Cost Δ | p-value | p-adj | Effect | Turns (base → treat) | Duration Δ | Pass (base → treat) |",
  );
  lines.push(
    "|------|-----------|-----------|-------------|--------------|--------|---------|-------|--------|----------------------|------------|---------------------|",
  );

  for (const row of rows) {
    const costTest = row.deltas.tests["cost"];
    const rowMinN = Math.min(row.baseline.sampleSize, row.treatment.sampleSize);
    const pStr = rowMinN < 10 ? "n<10" : (costTest?.pValue != null ? costTest.pValue.toFixed(3) : "—");
    const pAdjStr = rowMinN < 10 ? "n<10" : (costTest?.adjustedPValue != null ? costTest.adjustedPValue.toFixed(3) : "—");
    const effStr = costTest?.effectSizeLabel ?? "—";
    const sigMarker = rowMinN >= 10 && costTest?.adjustedSignificant ? " *" : "";
    lines.push(
      `| ${row.taskId} | ${conditionLabel(row.treatmentCondition)} | ${row.difficulty} | $${row.baseline.medianTotalCost.toFixed(4)} | $${row.treatment.medianTotalCost.toFixed(4)} | ${fmtDelta(row.deltas.costDelta)}${sigMarker} | ${pStr} | ${pAdjStr} | ${effStr} | ${row.baseline.medianTurns} → ${row.treatment.medianTurns} | ${fmtDelta(row.deltas.durationDelta)} | ${(row.baseline.passRate * 100).toFixed(0)}% → ${(row.treatment.passRate * 100).toFixed(0)}% |`,
    );
  }

  return lines.join("\n");
}

function renderStratifiedTable(rows: StratifiedComparison[]): string {
  const lines: string[] = [];

  lines.push("| Stratum | Condition | N (base) | N (treat) | Cost Δ | p-value | p-adj | Effect | Turns Δ | Duration Δ | Pass Δ |");
  lines.push("|---------|-----------|----------|-----------|--------|---------|-------|--------|---------|------------|--------|");

  for (const row of rows) {
    const costTest = row.deltas.tests["cost"];
    const rowMinN = Math.min(row.baseline.sampleSize, row.treatment.sampleSize);
    const pStr = rowMinN < 10 ? "n<10" : (costTest?.pValue != null ? costTest.pValue.toFixed(3) : "—");
    const pAdjStr = rowMinN < 10 ? "n<10" : (costTest?.adjustedPValue != null ? costTest.adjustedPValue.toFixed(3) : "—");
    const effStr = costTest?.effectSizeLabel ?? "—";
    const sigMarker = rowMinN >= 10 && costTest?.adjustedSignificant ? " *" : "";
    lines.push(
      `| ${row.label} | ${conditionLabel(row.treatmentCondition)} | ${row.baseline.sampleSize} | ${row.treatment.sampleSize} | ${fmtDelta(row.deltas.costDelta)}${sigMarker} | ${pStr} | ${pAdjStr} | ${effStr} | ${fmtDelta(row.deltas.turnsDelta)} | ${fmtDelta(row.deltas.durationDelta)} | ${fmtAbsDelta(row.deltas.passRateDelta)} |`,
    );
  }

  return lines.join("\n");
}

function fmtDelta(value: number | null): string {
  if (value === null) return "N/A";
  const pct = value * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

function fmtAbsDelta(value: number): string {
  const pct = value * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}pp`;
}

function fmtCI(ci: ConfidenceInterval | null, lowN = false): string {
  if (!ci) return "—";
  const base = `[${ci.lower.toFixed(1)}, ${ci.upper.toFixed(1)}]`;
  return lowN ? `${base} †` : base;
}

function fmtCIDuration(ci: ConfidenceInterval | null): string {
  if (!ci) return "—";
  return `[${fmtDuration(ci.lower)}, ${fmtDuration(ci.upper)}]`;
}

function fmtDuration(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

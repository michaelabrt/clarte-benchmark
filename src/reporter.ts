import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type {
  BenchmarkReport,
  ComparisonRow,
  AggregatedMetrics,
  MetricDeltas,
  StratifiedComparison,
  ConfidenceInterval,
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
  lines.push(renderSummaryTable(report.summary));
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

function renderSummaryTable(summary: {
  withContext: AggregatedMetrics;
  withoutContext: AggregatedMetrics;
  deltas: MetricDeltas;
}): string {
  const { withContext: wc, withoutContext: wo, deltas: d } = summary;
  const lines: string[] = [];
  const tests = d.tests;

  lines.push("| Metric | Without Context | With Context | Delta | 95% CI | p-value | Effect |");
  lines.push("|--------|----------------|--------------|-------|--------|---------|--------|");

  const row = (
    name: string,
    woVal: string,
    wcVal: string,
    delta: number | null,
    ci: ConfidenceInterval | null,
    testName?: string,
  ) => {
    const t = testName ? tests[testName] : undefined;
    const pStr = t?.pValue != null ? (t.pValue < 0.001 ? "<0.001" : t.pValue.toFixed(3)) : "—";
    const effStr = t?.effectSizeLabel ?? "—";
    const sigMarker = t?.significant ? " *" : "";
    lines.push(
      `| ${name} | ${woVal} | ${wcVal} | ${fmtDelta(delta)}${sigMarker} | ${fmtCI(ci)} | ${pStr} | ${effStr} |`,
    );
  };

  row("Input tokens (median)", String(wo.medianInputTokens), String(wc.medianInputTokens), d.inputTokensDelta, wo.ciInputTokens, "inputTokens");
  row("Output tokens (median)", String(wo.medianOutputTokens), String(wc.medianOutputTokens), d.outputTokensDelta, null, "outputTokens");
  row("Cost (median)", `$${wo.medianTotalCost.toFixed(4)}`, `$${wc.medianTotalCost.toFixed(4)}`, d.costDelta, wo.ciCost, "cost");
  row("Turns (median)", String(wo.medianTurns), String(wc.medianTurns), d.turnsDelta, wo.ciTurns, "turns");
  row("Exploration calls (median)", String(wo.medianExplorationCalls), String(wc.medianExplorationCalls), d.explorationCallsDelta, null, "explorationCalls");
  row("Editing calls (median)", String(wo.medianEditingCalls), String(wc.medianEditingCalls), d.editingCallsDelta, null, "editingCalls");

  lines.push(
    `| Cache hit rate (median) | ${(wo.medianCacheHitRate * 100).toFixed(0)}% | ${(wc.medianCacheHitRate * 100).toFixed(0)}% | ${fmtAbsDelta(d.cacheHitRateDelta)} | — | — | — |`,
  );
  lines.push(
    `| Duration (median) | ${fmtDuration(wo.medianDurationMs)} | ${fmtDuration(wc.medianDurationMs)} | ${fmtDelta(d.durationDelta)} | ${fmtCIDuration(wo.ciDuration)} | ${tests["duration"]?.pValue != null ? tests["duration"]!.pValue.toFixed(3) : "—"} | ${tests["duration"]?.effectSizeLabel ?? "—"} |`,
  );
  lines.push(
    `| Pass rate | ${(wo.passRate * 100).toFixed(0)}% | ${(wc.passRate * 100).toFixed(0)}% | ${fmtAbsDelta(d.passRateDelta)} | — | ${tests["passRate"]?.pValue != null ? tests["passRate"]!.pValue.toFixed(3) : "—"} | — |`,
  );
  lines.push(
    `| Median score | ${wo.medianScore.toFixed(2)} | ${wc.medianScore.toFixed(2)} | ${fmtAbsDelta(d.scoreDelta)} | — | — | — |`,
  );

  // Sample size
  lines.push("");
  lines.push(`**Sample size:** N=${wo.sampleSize} (without) / N=${wc.sampleSize} (with)`);

  // IQR section
  if (wo.iqrInputTokens > 0 || wc.iqrInputTokens > 0) {
    lines.push("");
    lines.push("**IQR (interquartile range):**");
    lines.push("");
    lines.push("| Metric | Without Context | With Context |");
    lines.push("|--------|----------------|--------------|");
    lines.push(`| Input tokens | ${wo.iqrInputTokens.toFixed(0)} | ${wc.iqrInputTokens.toFixed(0)} |`);
    lines.push(`| Output tokens | ${wo.iqrOutputTokens.toFixed(0)} | ${wc.iqrOutputTokens.toFixed(0)} |`);
    lines.push(`| Cost | $${wo.iqrTotalCost.toFixed(4)} | $${wc.iqrTotalCost.toFixed(4)} |`);
    lines.push(`| Turns | ${wo.iqrTurns.toFixed(1)} | ${wc.iqrTurns.toFixed(1)} |`);
    lines.push(`| Duration | ${wo.iqrDurationMs.toFixed(0)}ms | ${wc.iqrDurationMs.toFixed(0)}ms |`);
    lines.push(`| Cache hit rate | ${(wo.iqrCacheHitRate * 100).toFixed(1)}% | ${(wc.iqrCacheHitRate * 100).toFixed(1)}% |`);
  }

  return lines.join("\n");
}

function renderComparisonTable(rows: ComparisonRow[]): string {
  const lines: string[] = [];

  lines.push(
    "| Task | Difficulty | Cost (w/o) | Cost (w/) | Cost Δ | p-value | Effect | Turns (w/o → w/) | Duration Δ | Pass (w/o → w/) |",
  );
  lines.push(
    "|------|-----------|------------|-----------|--------|---------|--------|------------------|------------|-----------------|",
  );

  for (const row of rows) {
    const costTest = row.deltas.tests["cost"];
    const pStr = costTest?.pValue != null ? costTest.pValue.toFixed(3) : "—";
    const effStr = costTest?.effectSizeLabel ?? "—";
    lines.push(
      `| ${row.taskId} | ${row.difficulty} | $${row.withoutContext.medianTotalCost.toFixed(4)} | $${row.withContext.medianTotalCost.toFixed(4)} | ${fmtDelta(row.deltas.costDelta)} | ${pStr} | ${effStr} | ${row.withoutContext.medianTurns} → ${row.withContext.medianTurns} | ${fmtDelta(row.deltas.durationDelta)} | ${(row.withoutContext.passRate * 100).toFixed(0)}% → ${(row.withContext.passRate * 100).toFixed(0)}% |`,
    );
  }

  return lines.join("\n");
}

function renderStratifiedTable(rows: StratifiedComparison[]): string {
  const lines: string[] = [];

  lines.push("| Stratum | N (w/o) | N (w/) | Cost Δ | p-value | Effect | Turns Δ | Duration Δ | Pass Δ |");
  lines.push("|---------|---------|--------|--------|---------|--------|---------|------------|--------|");

  for (const row of rows) {
    const costTest = row.deltas.tests["cost"];
    const pStr = costTest?.pValue != null ? costTest.pValue.toFixed(3) : "—";
    const effStr = costTest?.effectSizeLabel ?? "—";
    lines.push(
      `| ${row.label} | ${row.withoutContext.sampleSize} | ${row.withContext.sampleSize} | ${fmtDelta(row.deltas.costDelta)} | ${pStr} | ${effStr} | ${fmtDelta(row.deltas.turnsDelta)} | ${fmtDelta(row.deltas.durationDelta)} | ${fmtAbsDelta(row.deltas.passRateDelta)} |`,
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

function fmtCI(ci: ConfidenceInterval | null): string {
  if (!ci) return "—";
  return `[${ci.lower.toFixed(1)}, ${ci.upper.toFixed(1)}]`;
}

function fmtCIDuration(ci: ConfidenceInterval | null): string {
  if (!ci) return "—";
  return `[${fmtDuration(ci.lower)}, ${fmtDuration(ci.upper)}]`;
}

function fmtDuration(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

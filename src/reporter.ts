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
  SessionMetrics,
} from "./types.js";
import { estimateCost } from "./cost.js";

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

  // Cost breakdown
  if (report.sessions.length > 0) {
    lines.push("## Cost Breakdown");
    lines.push("");
    lines.push(renderCostBreakdown(report.sessions, report.config.pricing));
    lines.push("");
  }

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

  // Per-session detail appendix
  if (report.config.verbose) {
    lines.push("## Session Detail Appendix");
    lines.push("");
    for (const s of report.sessions) {
      lines.push(`### ${s.taskId} [${s.condition}] rep ${s.repetition}`);
      lines.push("");
      lines.push(`- Turns: ${s.turns} | Wasted: ${s.wastedTurns} | After last edit: ${s.turnsAfterLastEdit}`);
      lines.push(`- First edit turn: ${s.firstEditTurn ?? "none"}`);
      lines.push("");
      lines.push("**Turn sequence:**");
      lines.push("");
      for (const t of s.turnDetails) {
        const tools = t.toolCalls.map((tc) => `${tc.tool}${tc.targetPath ? `(${tc.targetPath})` : ""}`).join(", ");
        lines.push(`${t.turnNumber}. [${t.durationMs.toFixed(0)}ms] ${tools || "(text only)"}`);
      }
      lines.push("");
      lines.push("**Evaluator results:**");
      lines.push("");
      for (const c of s.evaluation.criteria) {
        const icon = c.passed ? "PASS" : "FAIL";
        lines.push(`- [${icon}] ${c.name}: ${c.message}`);
      }
      lines.push("");
    }
  }

  // Limitations
  lines.push("## Limitations");
  lines.push("");
  lines.push("- **Evaluator-based pass/fail**: Tasks are scored by automated evaluators (test-pass, typecheck, content-match, etc.). An agent may produce a correct solution that fails an evaluator check (e.g., different naming conventions) or pass all evaluators with a subtly incorrect solution.");
  lines.push("- **Fixture representativeness**: Benchmark fixtures are small to medium TypeScript projects (≤5K LOC). Results may not generalize to larger codebases, other languages, or different project structures.");
  lines.push("- **Tool surface**: The benchmark agent has 6 tools (read, write, edit, glob, grep, bash) compared to Claude Code's 15+. Results may not generalize to the full tool set.");
  lines.push("- **Cache hit rate**: Excluded from comparison tables because it reflects API prompt caching behavior and scheduling order, not agent strategy. Per-session values are shown in the Session Details table for reference.");
  lines.push("- **Paired design**: Statistical tests use paired Wilcoxon signed-rank when sessions can be matched by taskId + repetition. Unpaired comparisons fall back to Mann-Whitney U, which has less statistical power at the same sample size.");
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
    case "stale-context": return "Stale Context";
    case "misleading-context": return "Misleading Context";
    case "with-diff-context": return "With Diff Context";
    case "with-brief-context": return "With Brief Context";
    case "ablation-snapshot": return "Ablation (-snapshot)";
    case "ablation-conventions": return "Ablation (-conventions)";
    case "ablation-test-mapping": return "Ablation (-test-mapping)";
    case "ablation-architecture": return "Ablation (-architecture)";
    case "ablation-guidelines": return "Ablation (-guidelines)";
    case "ablation-key-files": return "Ablation (-key-files)";
    case "ablation-dead-files": return "Ablation (-dead-files)";
    case "ablation-chokepoints": return "Ablation (-chokepoints)";
    case "ablation-tight-coupling": return "Ablation (-tight-coupling)";
    case "ablation-cross-cutting": return "Ablation (-cross-cutting)";
    case "ablation-instability-feedback": return "Ablation (-instability-feedback)";
    case "ablation-hidden-coupling": return "Ablation (-hidden-coupling)";
    case "ablation-hot-files": return "Ablation (-hot-files)";
    case "ablation-change-coupling": return "Ablation (-change-coupling)";
    case "ablation-layer-consistency": return "Ablation (-layer-consistency)";
    case "ablation-structure": return "Ablation (-structure)";
    case "ablation-low-value-combined": return "Ablation (-low-value-combined)";
    case "with-per-file-docs": return "With Per-File Docs";
    case "mcp-both": return "MCP (Both Tools)";
    case "mcp-inspect-only": return "MCP (Inspect Only)";
    case "mcp-impact-only": return "MCP (Impact Only)";
    case "with-hooks": return "With Hooks";
    default: {
      // delivery-* and other conditions: title-case the slug
      return c.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
    }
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
    // Cache hit rate excluded from IQR — it reflects scheduling/timing, not agent behavior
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

function renderCostBreakdown(sessions: SessionMetrics[], pricing: import("./types.js").ModelPricing): string {
  const lines: string[] = [];
  let totalInput = 0, totalOutput = 0, totalCacheWrite = 0, totalCacheRead = 0;

  for (const s of sessions) {
    totalInput += s.totalTokens.inputTokens;
    totalOutput += s.totalTokens.outputTokens;
    totalCacheWrite += s.totalTokens.cacheCreationTokens;
    totalCacheRead += s.totalTokens.cacheReadTokens;
  }

  const inputCost = (totalInput * pricing.inputPerMTok) / 1_000_000;
  const outputCost = (totalOutput * pricing.outputPerMTok) / 1_000_000;
  const cacheWriteCost = (totalCacheWrite * pricing.cacheWritePerMTok) / 1_000_000;
  const cacheReadCost = (totalCacheRead * pricing.cacheReadPerMTok) / 1_000_000;
  const totalCost = inputCost + outputCost + cacheWriteCost + cacheReadCost;

  lines.push("| Component | Tokens | Cost | % of Total |");
  lines.push("|-----------|--------|------|------------|");
  lines.push(`| Input | ${totalInput.toLocaleString()} | $${inputCost.toFixed(4)} | ${totalCost > 0 ? ((inputCost / totalCost) * 100).toFixed(1) : "0"}% |`);
  lines.push(`| Output | ${totalOutput.toLocaleString()} | $${outputCost.toFixed(4)} | ${totalCost > 0 ? ((outputCost / totalCost) * 100).toFixed(1) : "0"}% |`);
  lines.push(`| Cache Write | ${totalCacheWrite.toLocaleString()} | $${cacheWriteCost.toFixed(4)} | ${totalCost > 0 ? ((cacheWriteCost / totalCost) * 100).toFixed(1) : "0"}% |`);
  lines.push(`| Cache Read | ${totalCacheRead.toLocaleString()} | $${cacheReadCost.toFixed(4)} | ${totalCost > 0 ? ((cacheReadCost / totalCost) * 100).toFixed(1) : "0"}% |`);
  lines.push(`| **Total** | — | **$${totalCost.toFixed(4)}** | 100% |`);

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

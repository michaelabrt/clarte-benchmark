import { readFile } from "node:fs/promises";
import pc from "picocolors";
import type { BenchmarkReport, AggregatedMetrics, MetricDeltas } from "./types.js";

async function loadReport(path: string): Promise<BenchmarkReport> {
  const raw = await readFile(path, "utf-8");
  return JSON.parse(raw) as BenchmarkReport;
}

function fmtPct(value: number | null): string {
  if (value === null) return "N/A";
  const sign = value > 0 ? "+" : "";
  return `${sign}${(value * 100).toFixed(1)}%`;
}

function printMetricRow(
  label: string,
  oldVal: string,
  newVal: string,
  delta: string,
  sig = "",
) {
  const sigCol = sig ? pc.green(` ${sig}`) : "";
  console.log(
    `  ${label.padEnd(28)} ${oldVal.padStart(14)} ${newVal.padStart(14)} ${delta.padStart(10)}${sigCol}`,
  );
}

function compareAggregated(
  label: string,
  oldM: AggregatedMetrics,
  newM: AggregatedMetrics,
  oldD: MetricDeltas,
  newD: MetricDeltas,
) {
  console.log(pc.bold(`\n  ${label}`));
  console.log(pc.dim("  " + "─".repeat(72)));

  const header = `  ${"Metric".padEnd(28)} ${"Old".padStart(14)} ${"New".padStart(14)} ${"Change".padStart(10)}`;
  console.log(pc.dim(header));
  console.log(pc.dim("  " + "─".repeat(72)));

  const pctChange = (a: number, b: number) => (a === 0 ? 0 : (b - a) / a);

  printMetricRow("Input tokens (median)", String(oldM.medianInputTokens), String(newM.medianInputTokens), fmtPct(pctChange(oldM.medianInputTokens, newM.medianInputTokens)));
  printMetricRow("Output tokens (median)", String(oldM.medianOutputTokens), String(newM.medianOutputTokens), fmtPct(pctChange(oldM.medianOutputTokens, newM.medianOutputTokens)));
  printMetricRow("Cost (median)", `$${oldM.medianTotalCost.toFixed(4)}`, `$${newM.medianTotalCost.toFixed(4)}`, fmtPct(pctChange(oldM.medianTotalCost, newM.medianTotalCost)));
  printMetricRow("Turns (median)", String(oldM.medianTurns), String(newM.medianTurns), fmtPct(pctChange(oldM.medianTurns, newM.medianTurns)));
  printMetricRow("Exploration calls", String(oldM.medianExplorationCalls), String(newM.medianExplorationCalls), fmtPct(pctChange(oldM.medianExplorationCalls, newM.medianExplorationCalls)));
  printMetricRow("Editing calls", String(oldM.medianEditingCalls), String(newM.medianEditingCalls), fmtPct(pctChange(oldM.medianEditingCalls, newM.medianEditingCalls)));
  printMetricRow("Unique files read", String(oldM.medianUniqueFilesRead), String(newM.medianUniqueFilesRead), fmtPct(pctChange(oldM.medianUniqueFilesRead, newM.medianUniqueFilesRead)));
  printMetricRow("Files read, never edited", String(oldM.medianFilesReadButNeverEdited), String(newM.medianFilesReadButNeverEdited), fmtPct(pctChange(oldM.medianFilesReadButNeverEdited, newM.medianFilesReadButNeverEdited)));
  printMetricRow("Pass rate", `${(oldM.passRate * 100).toFixed(0)}%`, `${(newM.passRate * 100).toFixed(0)}%`, fmtPct(newM.passRate - oldM.passRate));

  console.log();
  console.log(pc.dim("  Context effectiveness (with-context delta):"));
  printMetricRow("  Token delta", fmtPct(oldD.inputTokensDelta), fmtPct(newD.inputTokensDelta), "");
  printMetricRow("  Cost delta", fmtPct(oldD.costDelta), fmtPct(newD.costDelta), "");
  printMetricRow("  Exploration delta", fmtPct(oldD.explorationCallsDelta), fmtPct(newD.explorationCallsDelta), "");
  printMetricRow("  Pass rate delta", fmtPct(oldD.passRateDelta), fmtPct(newD.passRateDelta), "");
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2 || args.includes("--help") || args.includes("-h")) {
    console.log(`
${pc.bold("bench:compare")} — Compare two benchmark reports

${pc.bold("Usage:")}
  npx tsx src/compare.ts <old-report.json> <new-report.json>

${pc.bold("Example:")}
  npx tsx src/compare.ts results/benchmark-v0.9.0-2026-02-10.json results/benchmark-v1.0.0-2026-02-15.json
`);
    process.exit(0);
  }

  const [oldPath, newPath] = args as [string, string];
  const oldReport = await loadReport(oldPath);
  const newReport = await loadReport(newPath);

  console.log(pc.bold(pc.cyan("\n  clarte-benchmark compare\n")));
  console.log(`  Old: ${pc.dim(oldPath)}`);
  console.log(`       clarte ${oldReport.clarteVersion} (${oldReport.gitSha}) — ${oldReport.timestamp.slice(0, 10)}`);
  console.log(`  New: ${pc.dim(newPath)}`);
  console.log(`       clarte ${newReport.clarteVersion} (${newReport.gitSha}) — ${newReport.timestamp.slice(0, 10)}`);

  // Overall summary: with-context condition
  compareAggregated(
    "With Context",
    oldReport.summary.withContext,
    newReport.summary.withContext,
    oldReport.summary.deltas,
    newReport.summary.deltas,
  );

  // Overall summary: without-context condition
  compareAggregated(
    "Without Context",
    oldReport.summary.withoutContext,
    newReport.summary.withoutContext,
    oldReport.summary.deltas,
    newReport.summary.deltas,
  );

  // Per-task comparison
  if (newReport.comparisons.length > 0) {
    console.log(pc.bold("\n  Per-Task Pass Rates"));
    console.log(pc.dim("  " + "─".repeat(72)));
    console.log(pc.dim(`  ${"Task".padEnd(35)} ${"Old (w/o→w/)".padStart(16)} ${"New (w/o→w/)".padStart(16)}`));
    console.log(pc.dim("  " + "─".repeat(72)));

    for (const newRow of newReport.comparisons) {
      const oldRow = oldReport.comparisons.find((r) => r.taskId === newRow.taskId);
      const oldStr = oldRow
        ? `${(oldRow.withoutContext.passRate * 100).toFixed(0)}%→${(oldRow.withContext.passRate * 100).toFixed(0)}%`
        : "—";
      const newStr = `${(newRow.withoutContext.passRate * 100).toFixed(0)}%→${(newRow.withContext.passRate * 100).toFixed(0)}%`;
      console.log(`  ${newRow.taskId.padEnd(35)} ${oldStr.padStart(16)} ${newStr.padStart(16)}`);
    }
  }

  console.log();
}

main().catch((err) => {
  console.error(pc.red(`Fatal: ${(err as Error).message}`));
  process.exit(1);
});

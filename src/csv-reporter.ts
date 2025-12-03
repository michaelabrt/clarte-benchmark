import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { BenchmarkReport } from "./types.js";

function reportBasename(report: BenchmarkReport): string {
  const version = report.clarteVersion.replace(/[^a-zA-Z0-9._-]/g, "");
  const date = report.timestamp.slice(0, 10);
  return `benchmark-v${version}-${date}`;
}

const CSV_HEADERS = [
  "taskId",
  "repoId",
  "condition",
  "repetition",
  "model",
  "passed",
  "score",
  "turns",
  "inputTokens",
  "outputTokens",
  "cacheCreationTokens",
  "cacheReadTokens",
  "totalCostUsd",
  "cacheHitRate",
  "explorationCalls",
  "editingCalls",
  "executionCalls",
  "toolCallCount",
  "firstEditTurn",
  "totalDurationMs",
  "setupDurationMs",
  "uniqueFilesRead",
  "filesReadButNeverEdited",
  "redundantFileReads",
  "wastedTurns",
  "turnsAfterLastEdit",
  "peakInputTokens",
] as const;

function escapeCSV(value: string | number | boolean | null): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function writeCsvReport(
  report: BenchmarkReport,
  outputDir: string,
): Promise<string> {
  await mkdir(outputDir, { recursive: true });
  const filename = `${reportBasename(report)}.csv`;
  const filepath = join(outputDir, filename);

  const rows: string[] = [CSV_HEADERS.join(",")];

  for (const s of report.sessions) {
    const values: (string | number | boolean | null)[] = [
      s.taskId,
      s.repoId,
      s.condition,
      s.repetition,
      s.model,
      s.evaluation.passed,
      s.evaluation.score,
      s.turns,
      s.totalTokens.inputTokens,
      s.totalTokens.outputTokens,
      s.totalTokens.cacheCreationTokens,
      s.totalTokens.cacheReadTokens,
      s.totalCostUsd,
      s.cacheHitRate,
      s.explorationCalls,
      s.editingCalls,
      s.executionCalls,
      s.toolCallCount,
      s.firstEditTurn,
      s.totalDurationMs,
      s.setupDurationMs,
      s.uniqueFilesRead,
      s.filesReadButNeverEdited,
      s.redundantFileReads,
      s.wastedTurns,
      s.turnsAfterLastEdit,
      s.peakInputTokens,
    ];
    rows.push(values.map(escapeCSV).join(","));
  }

  await writeFile(filepath, rows.join("\n") + "\n", "utf-8");
  return filepath;
}

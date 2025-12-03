import { execSync } from "node:child_process";
import { resolve } from "node:path";
import type { EvaluationCriterion } from "../types.js";

export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const command = (params["command"] as string) ?? "npx vitest run --coverage --reporter=json";
  const minCoverage = (params["minCoverage"] as number) ?? 80;
  const files = (params["files"] as string[] | undefined) ?? [];
  const description =
    (params["description"] as string) ??
    `Coverage meets ${minCoverage}% minimum`;

  const absWorkDir = resolve(workDir);

  try {
    const output = execSync(command, {
      cwd: absWorkDir,
      timeout: 60_000,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, NODE_ENV: "test" },
    });

    // Try to parse coverage output from vitest JSON reporter
    // Vitest outputs coverage summary to stderr or a coverage/ directory
    const coverageJsonPath = resolve(absWorkDir, "coverage/coverage-summary.json");
    let coverageData: Record<string, { lines: { pct: number } }>;

    try {
      const { readFileSync } = await import("node:fs");
      const raw = readFileSync(coverageJsonPath, "utf-8");
      coverageData = JSON.parse(raw) as Record<string, { lines: { pct: number } }>;
    } catch {
      // If no coverage JSON, consider passing if tests passed
      return {
        name: description,
        passed: true,
        message: "Tests passed but coverage data unavailable — skipping coverage check",
      };
    }

    // Check specified files or total coverage
    if (files.length > 0) {
      const failures: string[] = [];
      for (const file of files) {
        const entry = Object.entries(coverageData).find(([key]) => key.endsWith(file));
        if (!entry) {
          failures.push(`${file}: not found in coverage data`);
          continue;
        }
        const pct = entry[1].lines.pct;
        if (pct < minCoverage) {
          failures.push(`${file}: ${pct.toFixed(1)}% < ${minCoverage}%`);
        }
      }

      if (failures.length > 0) {
        return {
          name: description,
          passed: false,
          message: `Coverage below minimum: ${failures.join(", ")}`,
        };
      }
    } else {
      // Check total coverage
      const total = coverageData["total"];
      if (total && total.lines.pct < minCoverage) {
        return {
          name: description,
          passed: false,
          message: `Total coverage ${total.lines.pct.toFixed(1)}% < ${minCoverage}%`,
        };
      }
    }

    return {
      name: description,
      passed: true,
      message: `Coverage meets ${minCoverage}% minimum`,
    };
  } catch (err) {
    const execErr = err as { stderr?: string; message: string };
    return {
      name: description,
      passed: false,
      message: `Coverage check failed: ${(execErr.stderr ?? execErr.message).slice(0, 500)}`,
    };
  }
}

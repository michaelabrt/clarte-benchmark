import { execSync } from "node:child_process";
import { resolve } from "node:path";
import type { EvaluationCriterion } from "../types.js";

export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const command = (params["command"] as string) ?? "npx vitest run";
  const minTests = (params["minimum"] as number) ?? (params["minTests"] as number) ?? 1;
  const description =
    (params["description"] as string) ?? `test-count: at least ${minTests} tests pass`;
  const absWorkDir = resolve(workDir);

  try {
    const output = execSync(command, {
      cwd: absWorkDir,
      timeout: 60_000,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    const count = parseTestCount(output);
    const passed = count >= minTests;

    return {
      name: description,
      passed,
      message: passed
        ? `${count} tests passed (minimum: ${minTests})`
        : `Only ${count} tests passed (minimum: ${minTests})`,
    };
  } catch (err) {
    const execErr = err as { stdout?: string; stderr?: string };
    const output = [execErr.stdout, execErr.stderr].filter(Boolean).join("\n");
    const count = parseTestCount(output);

    return {
      name: description,
      passed: false,
      message: `Tests failed. Found ${count} passing tests (minimum: ${minTests})`,
    };
  }
}

/** Parse vitest output for test count. Handles "Tests  N passed" format. */
export function parseTestCount(output: string): number {
  // Vitest output: "Tests  12 passed"  or "Tests  3 passed | 1 failed"
  const match = output.match(/Tests\s+(\d+)\s+passed/);
  return match ? parseInt(match[1]!, 10) : 0;
}

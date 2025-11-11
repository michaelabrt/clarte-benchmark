import { execSync } from "node:child_process";
import { resolve } from "node:path";
import type { EvaluationCriterion } from "../types.js";

export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const command = (params["command"] as string) ?? "npx tsc --noEmit";
  const description =
    (params["description"] as string) ?? `typecheck: ${command}`;
  const absWorkDir = resolve(workDir);

  try {
    execSync(command, {
      cwd: absWorkDir,
      timeout: 60_000,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    return {
      name: description,
      passed: true,
      message: "Type checking passed",
    };
  } catch (err) {
    const execErr = err as { stdout?: string; stderr?: string };
    const output = [execErr.stdout, execErr.stderr]
      .filter(Boolean)
      .join("\n")
      .slice(0, 2000);

    return {
      name: description,
      passed: false,
      message: `Type errors found:\n${output}`,
    };
  }
}

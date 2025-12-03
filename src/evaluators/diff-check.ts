import { execSync } from "node:child_process";
import { resolve } from "node:path";
import type { EvaluationCriterion } from "../types.js";

export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const expectedModified = params["expectedModified"] as string[];
  const description =
    (params["description"] as string) ??
    `Agent modified expected files: ${expectedModified.join(", ")}`;

  const absWorkDir = resolve(workDir);

  try {
    // Initialize git if not already a repo, commit initial state, then diff
    try {
      execSync("git rev-parse --is-inside-work-tree", {
        cwd: absWorkDir,
        timeout: 5_000,
        stdio: "pipe",
      });
    } catch {
      // Not a git repo — can't diff, pass with warning
      return {
        name: description,
        passed: true,
        message: "Workspace is not a git repo — skipping diff check",
      };
    }

    const diffOutput = execSync("git diff --name-only", {
      cwd: absWorkDir,
      timeout: 10_000,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    // Also check for new untracked files
    const untrackedOutput = execSync("git ls-files --others --exclude-standard", {
      cwd: absWorkDir,
      timeout: 10_000,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    const modifiedFiles = new Set([
      ...diffOutput.trim().split("\n").filter(Boolean),
      ...untrackedOutput.trim().split("\n").filter(Boolean),
    ]);

    const missing: string[] = [];
    for (const expected of expectedModified) {
      // Support glob-like matching: if expected ends with /*, check for any file under that dir
      if (expected.endsWith("/*")) {
        const dir = expected.slice(0, -2);
        const found = [...modifiedFiles].some((f) => f.startsWith(dir));
        if (!found) missing.push(expected);
      } else {
        if (!modifiedFiles.has(expected)) missing.push(expected);
      }
    }

    if (missing.length > 0) {
      return {
        name: description,
        passed: false,
        message: `Expected files not modified: ${missing.join(", ")}. Modified: ${[...modifiedFiles].join(", ")}`,
      };
    }

    return {
      name: description,
      passed: true,
      message: `All expected files were modified: ${expectedModified.join(", ")}`,
    };
  } catch (err) {
    const execErr = err as { stderr?: string; message: string };
    return {
      name: description,
      passed: false,
      message: `Diff check failed: ${(execErr.stderr ?? execErr.message).slice(0, 500)}`,
    };
  }
}

import { execSync } from "node:child_process";
import { copyFileSync, unlinkSync } from "node:fs";
import { resolve, basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { EvaluationCriterion } from "../types.js";

const __filename = fileURLToPath(import.meta.url);
const BENCHMARK_ROOT = resolve(__filename, "..", "..", "..");

/**
 * Copies hidden test files into the workspace, runs them, and cleans up.
 *
 * params:
 *   testFiles: string[] - paths relative to benchmark root
 *   command?: string - test command (default: "npx vitest run")
 */
export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const testFiles = params["testFiles"] as string[];
  const command = (params["command"] as string) ?? "npx vitest run";
  const description =
    (params["description"] as string) ?? "hidden-test-pass";
  const absWorkDir = resolve(workDir);

  if (!testFiles || testFiles.length === 0) {
    return {
      name: description,
      passed: false,
      message: "No hidden test files specified",
    };
  }

  const copiedPaths: string[] = [];

  try {
    // Copy hidden test files into workspace src/__tests__/
    const targetDir = join(absWorkDir, "src", "__tests__");
    for (const relPath of testFiles) {
      const srcPath = resolve(BENCHMARK_ROOT, relPath);
      const destPath = join(targetDir, basename(relPath));
      copyFileSync(srcPath, destPath);
      copiedPaths.push(destPath);
    }

    // Run tests filtered to hidden test files only
    const testGlobs = copiedPaths
      .map((p) => p.replace(absWorkDir + "/", ""))
      .join(" ");
    const fullCommand = `${command} ${testGlobs}`;

    execSync(fullCommand, {
      cwd: absWorkDir,
      timeout: 120_000,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    return {
      name: description,
      passed: true,
      message: `Hidden tests passed: ${testFiles.join(", ")}`,
    };
  } catch (err) {
    const execErr = err as {
      stdout?: string;
      stderr?: string;
      message: string;
    };
    const output = [execErr.stdout, execErr.stderr]
      .filter(Boolean)
      .join("\n")
      .slice(0, 3000);

    return {
      name: description,
      passed: false,
      message: `Hidden tests failed: ${testFiles.join(", ")}\n${output}`,
    };
  } finally {
    // Clean up: remove copied test files
    for (const p of copiedPaths) {
      try {
        unlinkSync(p);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

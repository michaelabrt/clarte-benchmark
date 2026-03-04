import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fg from "fast-glob";
import type { EvaluationCriterion } from "../types.js";

/**
 * Search all files matching a glob pattern for a regex pattern.
 *
 * Params:
 *   glob        - Glob pattern relative to workDir (e.g. "src/**\/*.ts")
 *   pattern     - Regex pattern to search for
 *   shouldMatch - true (default): pass if ANY file contains the pattern
 *                 false: pass if NO file contains the pattern
 *   description - Human-readable description for the criterion
 */
export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const globPattern = params["glob"] as string;
  const pattern = params["pattern"] as string;
  const shouldMatch = (params["shouldMatch"] as boolean) ?? true;
  const description =
    (params["description"] as string) ?? `glob-content-match: ${pattern} in ${globPattern}`;

  try {
    const regex = new RegExp(pattern, "s");
    const matchedFiles: string[] = [];

    const files = await fg(globPattern, { cwd: workDir });
    for (const file of files) {
      const absPath = join(workDir, file);
      try {
        const content = await readFile(absPath, "utf-8");
        if (regex.test(content)) {
          matchedFiles.push(file);
        }
      } catch {
        // Unreadable file — skip
      }
    }

    const found = matchedFiles.length > 0;
    const passed = shouldMatch ? found : !found;

    return {
      name: description,
      passed,
      message: passed
        ? shouldMatch
          ? `Pattern found in: ${matchedFiles.slice(0, 3).join(", ")}${matchedFiles.length > 3 ? ` (+${matchedFiles.length - 3} more)` : ""}`
          : `Pattern correctly absent from all files matching ${globPattern}`
        : shouldMatch
          ? `Pattern not found in any file matching ${globPattern}`
          : `Pattern should be absent but found in: ${matchedFiles.slice(0, 3).join(", ")}`,
    };
  } catch (err) {
    return {
      name: description,
      passed: false,
      message: `Error evaluating glob-content-match: ${(err as Error).message}`,
    };
  }
}

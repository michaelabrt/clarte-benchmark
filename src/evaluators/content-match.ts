import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { EvaluationCriterion } from "../types.js";

export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const filePath = params["path"] as string;
  const pattern = params["pattern"] as string;
  const shouldMatch = (params["shouldMatch"] as boolean) ?? true;
  const description = (params["description"] as string) ?? `content-match: ${pattern} in ${filePath}`;

  try {
    const absPath = resolve(workDir, filePath);
    const content = await readFile(absPath, "utf-8");
    const regex = new RegExp(pattern, "s");
    const matches = regex.test(content);

    const passed = shouldMatch ? matches : !matches;

    return {
      name: description,
      passed,
      message: passed
        ? shouldMatch
          ? `Pattern found in ${filePath}`
          : `Pattern correctly absent from ${filePath}`
        : shouldMatch
          ? `Pattern not found in ${filePath}`
          : `Pattern should not match but does in ${filePath}`,
    };
  } catch (err) {
    return {
      name: description,
      passed: false,
      message: `Error reading ${filePath}: ${(err as Error).message}`,
    };
  }
}

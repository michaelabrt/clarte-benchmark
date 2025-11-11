import { access } from "node:fs/promises";
import { resolve } from "node:path";
import type { EvaluationCriterion } from "../types.js";

export async function evaluate(
  workDir: string,
  params: Record<string, unknown>,
): Promise<EvaluationCriterion> {
  const filePath = params["path"] as string;
  const shouldExist = (params["shouldExist"] as boolean) ?? true;
  const absPath = resolve(workDir, filePath);

  try {
    await access(absPath);
    return {
      name: `file-exists: ${filePath}`,
      passed: shouldExist,
      message: shouldExist
        ? `File exists: ${filePath}`
        : `File should not exist but does: ${filePath}`,
    };
  } catch {
    return {
      name: `file-exists: ${filePath}`,
      passed: !shouldExist,
      message: shouldExist
        ? `File not found: ${filePath}`
        : `File correctly absent: ${filePath}`,
    };
  }
}

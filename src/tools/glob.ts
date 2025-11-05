import fg from "fast-glob";
import { resolve } from "node:path";
import type { ToolExecutionResult } from "../types.js";

export async function executeTool(
  workspaceDir: string,
  input: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const start = performance.now();
  const pattern = input["pattern"] as string;

  try {
    const absWorkspace = resolve(workspaceDir);
    const matches = await fg(pattern, {
      cwd: absWorkspace,
      dot: false,
      ignore: ["node_modules/**", ".git/**", "dist/**"],
      onlyFiles: true,
    });

    matches.sort();

    const output =
      matches.length === 0
        ? `No files matched pattern: ${pattern}`
        : matches.join("\n");

    return {
      output,
      record: {
        tool: "glob",
        category: "exploration",
        durationMs: performance.now() - start,
        success: true,
        timestamp: Date.now(),
      },
    };
  } catch (err) {
    return {
      output: `Error: ${(err as Error).message}`,
      record: {
        tool: "glob",
        category: "exploration",
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }
}

import fg from "fast-glob";
import { resolve } from "node:path";
import type { ToolExecutionResult } from "../types.js";

const MAX_FILES = 500;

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

    let output: string;
    if (matches.length === 0) {
      output = `No files matched pattern: ${pattern}`;
    } else if (matches.length > MAX_FILES) {
      const truncated = matches.slice(0, MAX_FILES);
      output = truncated.join("\n") + `\n\n... and ${matches.length - MAX_FILES} more files (${matches.length} total)`;
    } else {
      output = matches.join("\n");
    }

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

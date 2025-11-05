import fg from "fast-glob";
import { readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import type { ToolExecutionResult } from "../types.js";

const MAX_RESULTS = 200;
const MAX_LINE_LENGTH = 500;

export async function executeTool(
  workspaceDir: string,
  input: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const start = performance.now();
  const pattern = input["pattern"] as string;
  const fileGlob = (input["glob"] as string | undefined) ?? "**/*";

  try {
    const absWorkspace = resolve(workspaceDir);
    const regex = new RegExp(pattern, "i");

    const files = await fg(fileGlob, {
      cwd: absWorkspace,
      dot: false,
      ignore: [
        "node_modules/**",
        ".git/**",
        "dist/**",
        "**/*.png",
        "**/*.jpg",
        "**/*.ico",
        "**/*.woff*",
        "**/*.lock",
      ],
      onlyFiles: true,
    });

    files.sort();

    const results: string[] = [];
    for (const file of files) {
      if (results.length >= MAX_RESULTS) break;

      try {
        const content = await readFile(join(absWorkspace, file), "utf-8");
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          if (results.length >= MAX_RESULTS) break;
          const line = lines[i]!;
          if (regex.test(line)) {
            const truncated =
              line.length > MAX_LINE_LENGTH
                ? line.slice(0, MAX_LINE_LENGTH) + "..."
                : line;
            results.push(`${file}:${i + 1}:${truncated}`);
          }
        }
      } catch {
        // Skip binary or unreadable files
      }
    }

    const output =
      results.length === 0
        ? `No matches for pattern: ${pattern}`
        : results.join("\n");

    return {
      output,
      record: {
        tool: "grep",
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
        tool: "grep",
        category: "exploration",
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }
}

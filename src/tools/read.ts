import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { ToolExecutionResult } from "../types.js";

const MAX_LINES = 2000;

export async function executeTool(
  workspaceDir: string,
  input: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const start = performance.now();
  const filePath = input["file_path"] as string;
  const offset = (input["offset"] as number | undefined) ?? 0;
  const limit = (input["limit"] as number | undefined) ?? MAX_LINES;

  try {
    const absPath = resolve(workspaceDir, filePath);
    if (!absPath.startsWith(resolve(workspaceDir))) {
      throw new Error("Path escapes workspace");
    }

    const content = await readFile(absPath, "utf-8");
    const lines = content.split("\n");
    const sliced = lines.slice(offset, offset + limit);
    const numbered = sliced
      .map((line, i) => `${String(offset + i + 1).padStart(6)}\t${line}`)
      .join("\n");

    const truncated = sliced.length < lines.length;
    const output = truncated
      ? `${numbered}\n\n(${lines.length} total lines, showing ${offset + 1}-${offset + sliced.length})`
      : numbered;

    return {
      output,
      record: {
        tool: "read",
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
        tool: "read",
        category: "exploration",
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }
}

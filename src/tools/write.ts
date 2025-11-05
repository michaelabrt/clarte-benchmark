import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { ToolExecutionResult } from "../types.js";

export async function executeTool(
  workspaceDir: string,
  input: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const start = performance.now();
  const filePath = input["file_path"] as string;
  const content = input["content"] as string;

  try {
    const absPath = resolve(workspaceDir, filePath);
    if (!absPath.startsWith(resolve(workspaceDir))) {
      throw new Error("Path escapes workspace");
    }

    await mkdir(dirname(absPath), { recursive: true });
    await writeFile(absPath, content, "utf-8");

    return {
      output: `Successfully wrote ${content.length} bytes to ${filePath}`,
      record: {
        tool: "write",
        category: "editing",
        durationMs: performance.now() - start,
        success: true,
        timestamp: Date.now(),
      },
    };
  } catch (err) {
    return {
      output: `Error: ${(err as Error).message}`,
      record: {
        tool: "write",
        category: "editing",
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }
}

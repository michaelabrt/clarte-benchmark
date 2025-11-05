import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { ToolExecutionResult } from "../types.js";

export async function executeTool(
  workspaceDir: string,
  input: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const start = performance.now();
  const filePath = input["file_path"] as string;
  const oldString = input["old_string"] as string;
  const newString = input["new_string"] as string;

  try {
    const absPath = resolve(workspaceDir, filePath);
    if (!absPath.startsWith(resolve(workspaceDir))) {
      throw new Error("Path escapes workspace");
    }

    const content = await readFile(absPath, "utf-8");

    const firstIndex = content.indexOf(oldString);
    if (firstIndex === -1) {
      throw new Error(
        `old_string not found in ${filePath}. Make sure it matches exactly.`,
      );
    }

    const secondIndex = content.indexOf(oldString, firstIndex + 1);
    if (secondIndex !== -1) {
      throw new Error(
        `old_string is ambiguous — found multiple matches in ${filePath}. Provide more context.`,
      );
    }

    const updated = content.replace(oldString, newString);
    await writeFile(absPath, updated, "utf-8");

    return {
      output: `Successfully edited ${filePath}`,
      record: {
        tool: "edit",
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
        tool: "edit",
        category: "editing",
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }
}

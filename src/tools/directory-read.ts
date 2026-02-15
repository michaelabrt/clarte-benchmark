import { readFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import type { ToolExecutionResult, ToolExecutor } from "../types.js";
import { executeTool as baseReadTool } from "./read.js";

/**
 * Get the directory key for a file path (matching the grouping logic in repos/index.ts).
 * Uses second-level directory (e.g. `src/services/` from `src/services/user-service.ts`).
 * Files directly in `src/` get grouped under `src/`.
 */
function directoryKey(filePath: string): string {
  const dir = dirname(filePath);
  if (dir === "src") return "src/";
  const parts = dir.split("/");
  if (parts.length >= 2) return parts.slice(0, 2).join("/") + "/";
  return dir + "/";
}

/**
 * Create a read tool executor that injects per-directory context on the
 * first read of any file in a given directory. Simulates Claude Code's
 * PreToolUse hook injecting additionalContext on Read, but aggregated
 * at the directory level to reduce context inflation.
 *
 * Key behavior: context is injected once per directory, not per file.
 * After the first file in `src/services/` is read, subsequent reads
 * of other files in `src/services/` do not inject again.
 */
export function createDirectoryReadExecutor(workspaceDir: string): ToolExecutor {
  let directoryContext: Record<string, string> | null = null;
  let loaded = false;
  const injectedDirs = new Set<string>();

  async function loadMap(): Promise<Record<string, string> | null> {
    if (loaded) return directoryContext;
    loaded = true;
    try {
      const mapPath = join(workspaceDir, ".clarte", "hooks", "directory-context.json");
      const content = await readFile(mapPath, "utf-8");
      directoryContext = JSON.parse(content);
    } catch {
      directoryContext = null;
    }
    return directoryContext;
  }

  return async (wsDir: string, input: Record<string, unknown>): Promise<ToolExecutionResult> => {
    const result = await baseReadTool(wsDir, input);

    // Only inject on successful reads
    if (!result.record.success) return result;

    const map = await loadMap();
    if (!map) return result;

    const filePath = input["file_path"] as string;
    const rel = relative(resolve(wsDir), resolve(wsDir, filePath)).replace(/\\/g, "/");
    const dirKey = directoryKey(rel);

    // Inject once per directory
    if (!injectedDirs.has(dirKey) && map[dirKey]) {
      injectedDirs.add(dirKey);
      result.output += `\n\n[Context for ${dirKey}]\n${map[dirKey]}`;
    }

    return result;
  };
}

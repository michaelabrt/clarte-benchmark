import { readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import type { ToolExecutionResult, ToolExecutor } from "../types.js";
import { executeTool as baseReadTool } from "./read.js";

/**
 * Create a read tool executor that appends graph context from the hooks
 * context-map.json when a file has an entry. Simulates Claude Code's
 * PreToolUse hook injecting additionalContext on Read.
 */
export function createHooksReadExecutor(workspaceDir: string): ToolExecutor {
  let contextMap: Record<string, string> | null = null;
  let loaded = false;

  async function loadMap(): Promise<Record<string, string> | null> {
    if (loaded) return contextMap;
    loaded = true;
    try {
      const mapPath = join(workspaceDir, ".clarte", "hooks", "context-map.json");
      const content = await readFile(mapPath, "utf-8");
      contextMap = JSON.parse(content);
    } catch {
      contextMap = null;
    }
    return contextMap;
  }

  return async (wsDir: string, input: Record<string, unknown>): Promise<ToolExecutionResult> => {
    const result = await baseReadTool(wsDir, input);

    // Only inject on successful reads
    if (!result.record.success) return result;

    const map = await loadMap();
    if (!map) return result;

    const filePath = input["file_path"] as string;
    const rel = relative(resolve(wsDir), resolve(wsDir, filePath)).replace(/\\/g, "/");

    const ctx = map[rel] || map[filePath];
    if (ctx) {
      result.output += `\n\n[Graph context for ${rel}]\n${ctx}`;
    }

    return result;
  };
}

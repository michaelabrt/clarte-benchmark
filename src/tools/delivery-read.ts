import { readFile, readdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { minimatch } from "minimatch";
import type { ToolExecutionResult, ToolExecutor } from "../types.js";
import { executeTool as baseReadTool } from "./read.js";

interface ScopedRule {
  /** Glob patterns from paths: frontmatter */
  patterns: string[];
  /** Markdown body (without frontmatter) */
  body: string;
}

export interface DeliveryReadOptions {
  /** Only inject dossier for files in this set (routing-conditional gating). */
  matchedFiles?: Set<string>;
  /** Use file-dossiers-trimmed.json instead of file-dossiers.json. */
  useTrimmed?: boolean;
}

/**
 * Create a read tool executor that injects:
 * 1. Scoped rule content when a file matches paths: frontmatter globs
 * 2. Enriched hooks context-map data for per-file graph context
 *
 * Simulates Claude Code's scoped rules loading + PreToolUse hook injection.
 *
 * Options:
 * - matchedFiles: only inject dossier for files in this set
 * - useTrimmed: load file-dossiers-trimmed.json instead of file-dossiers.json
 */
export function createDeliveryReadExecutor(
  workspaceDir: string,
  options?: DeliveryReadOptions,
): ToolExecutor {
  let scopedRules: ScopedRule[] | null = null;
  let contextMap: Record<string, string> | null = null;
  let loaded = false;

  const dossierFile = options?.useTrimmed ? "file-dossiers-trimmed.json" : "file-dossiers.json";

  async function loadDeliveryData(): Promise<void> {
    if (loaded) return;
    loaded = true;

    // Load scoped rules from .claude/rules/clarte-*.md
    try {
      const rulesDir = join(workspaceDir, ".claude", "rules");
      const entries = await readdir(rulesDir);
      scopedRules = [];
      for (const entry of entries) {
        if (!entry.startsWith("clarte-") || !entry.endsWith(".md")) continue;
        const content = await readFile(join(rulesDir, entry), "utf-8");
        const parsed = parseScopedRule(content);
        if (parsed) scopedRules.push(parsed);
      }
    } catch {
      scopedRules = null;
    }

    // Load enriched hooks data (dossier file preferred, context-map.json fallback)
    try {
      const dossierPath = join(workspaceDir, ".clarte", "hooks", dossierFile);
      const content = await readFile(dossierPath, "utf-8");
      contextMap = JSON.parse(content);
    } catch {
      try {
        const mapPath = join(workspaceDir, ".clarte", "hooks", "context-map.json");
        const content = await readFile(mapPath, "utf-8");
        contextMap = JSON.parse(content);
      } catch {
        contextMap = null;
      }
    }
  }

  return async (wsDir: string, input: Record<string, unknown>): Promise<ToolExecutionResult> => {
    const result = await baseReadTool(wsDir, input);
    if (!result.record.success) return result;

    await loadDeliveryData();

    const filePath = input["file_path"] as string;
    const rel = relative(resolve(wsDir), resolve(wsDir, filePath)).replace(/\\/g, "/");

    // Inject matching scoped rules
    if (scopedRules) {
      for (const rule of scopedRules) {
        const matches = rule.patterns.some((p) => minimatch(rel, p));
        if (matches) {
          result.output += `\n\n[Scoped guidelines for ${rel}]\n${rule.body}`;
          break; // one rule per read (most specific wins)
        }
      }
    }

    // Inject enriched hooks context-map (gated by matchedFiles if provided)
    if (contextMap) {
      const shouldInject = !options?.matchedFiles || options.matchedFiles.has(rel);
      if (shouldInject) {
        const ctx = contextMap[rel] || contextMap[filePath];
        if (ctx) {
          result.output += `\n\n[Graph context for ${rel}]\n${ctx}`;
        }
      }
    }

    return result;
  };
}

/**
 * Parse a scoped rule file: extract paths: from YAML frontmatter and body.
 */
function parseScopedRule(content: string): ScopedRule | null {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
  if (!match) return null;

  const frontmatter = match[1]!;
  const body = match[2]!.trim();

  // Extract paths: ["src/core/**"]
  const pathsMatch = frontmatter.match(/paths:\s*(\[.*\])/);
  if (!pathsMatch) return null;

  try {
    const patterns = JSON.parse(pathsMatch[1]!) as string[];
    return { patterns, body };
  } catch {
    return null;
  }
}

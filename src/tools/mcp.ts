/**
 * MCP tool executors and definitions for clarte architecture queries.
 * These wrap clarte's query functions against a pre-generated graph.json.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import type { ToolExecutor, ToolExecutionResult, ToolCallRecord, McpToolName } from "../types.js";
import type { AnalysisGraph } from "./mcp/types.js";
import { getBlastRadius, getTestMap, getHiddenCouplings, checkChange } from "./mcp/queries.js";
import { formatBlastRadius, formatTestMap, formatHiddenCouplings, formatCheckChange } from "./mcp/formatters.js";

const EXPECTED_VERSION = 2;

// Lazy-loaded graph cache per workspace
const graphCache = new Map<string, AnalysisGraph>();

async function loadGraph(workspaceDir: string): Promise<AnalysisGraph> {
  const cached = graphCache.get(workspaceDir);
  if (cached) return cached;

  const graphPath = join(workspaceDir, ".clarte", "graph.json");
  const content = await readFile(graphPath, "utf-8");
  const graph: AnalysisGraph = JSON.parse(content);

  if (graph.version !== EXPECTED_VERSION) {
    throw new Error(
      `Analysis graph version mismatch: found v${graph.version}, expected v${EXPECTED_VERSION}.`,
    );
  }

  graphCache.set(workspaceDir, graph);
  return graph;
}

function makeRecord(tool: McpToolName, start: number, success: boolean): ToolCallRecord {
  return {
    tool,
    category: "exploration",
    durationMs: performance.now() - start,
    success,
    timestamp: Date.now(),
  };
}

// ── Tool Executors ──

const blastRadiusExecutor: ToolExecutor = async (
  workspaceDir,
  input,
): Promise<ToolExecutionResult> => {
  const start = performance.now();
  try {
    const graph = await loadGraph(workspaceDir);
    const filePath = input["file_path"] as string | undefined;
    const maxDepth = (input["max_depth"] as number | undefined) ?? -1;

    if (!filePath) {
      return {
        output: "Error: file_path is required (git auto-detection not available in benchmark).",
        record: makeRecord("clarte_blast_radius", start, false),
      };
    }

    const result = getBlastRadius(graph, filePath, maxDepth);
    return {
      output: formatBlastRadius(result),
      record: makeRecord("clarte_blast_radius", start, true),
    };
  } catch (err) {
    return {
      output: `Error: ${(err as Error).message}`,
      record: makeRecord("clarte_blast_radius", start, false),
    };
  }
};

const testMapExecutor: ToolExecutor = async (
  workspaceDir,
  input,
): Promise<ToolExecutionResult> => {
  const start = performance.now();
  try {
    const graph = await loadGraph(workspaceDir);
    const changedFiles = input["changed_files"] as string[] | undefined;

    if (!changedFiles || changedFiles.length === 0) {
      return {
        output: "Error: changed_files is required (git auto-detection not available in benchmark).",
        record: makeRecord("clarte_test_map", start, false),
      };
    }

    const result = getTestMap(graph, changedFiles);
    return {
      output: formatTestMap(result),
      record: makeRecord("clarte_test_map", start, true),
    };
  } catch (err) {
    return {
      output: `Error: ${(err as Error).message}`,
      record: makeRecord("clarte_test_map", start, false),
    };
  }
};

const hiddenCouplingsExecutor: ToolExecutor = async (
  workspaceDir,
  input,
): Promise<ToolExecutionResult> => {
  const start = performance.now();
  try {
    const graph = await loadGraph(workspaceDir);
    const filePath = input["file_path"] as string;

    if (!filePath) {
      return {
        output: "Error: file_path is required.",
        record: makeRecord("clarte_hidden_couplings", start, false),
      };
    }

    const result = getHiddenCouplings(graph, filePath);
    return {
      output: formatHiddenCouplings(result),
      record: makeRecord("clarte_hidden_couplings", start, true),
    };
  } catch (err) {
    return {
      output: `Error: ${(err as Error).message}`,
      record: makeRecord("clarte_hidden_couplings", start, false),
    };
  }
};

const checkChangeExecutor: ToolExecutor = async (
  workspaceDir,
  input,
): Promise<ToolExecutionResult> => {
  const start = performance.now();
  try {
    const graph = await loadGraph(workspaceDir);
    const fromFile = input["from_file"] as string;
    const toFile = input["to_file"] as string;

    if (!fromFile || !toFile) {
      return {
        output: "Error: both from_file and to_file are required.",
        record: makeRecord("clarte_check_change", start, false),
      };
    }

    const result = checkChange(graph, fromFile, toFile);
    return {
      output: formatCheckChange(result),
      record: makeRecord("clarte_check_change", start, true),
    };
  } catch (err) {
    return {
      output: `Error: ${(err as Error).message}`,
      record: makeRecord("clarte_check_change", start, false),
    };
  }
};

// ── Exports ──

export const MCP_TOOL_EXECUTORS: Record<McpToolName, ToolExecutor> = {
  clarte_blast_radius: blastRadiusExecutor,
  clarte_test_map: testMapExecutor,
  clarte_hidden_couplings: hiddenCouplingsExecutor,
  clarte_check_change: checkChangeExecutor,
};

export const MCP_TOOL_DEFINITIONS: Anthropic.Tool[] = [
  {
    name: "clarte_blast_radius",
    description:
      "Get the full dependency impact of modifying a file -- all direct and transitive dependents, " +
      "files that historically co-change with it, and every test that should be run. " +
      "Returns data beyond what CLAUDE.md contains. Call this BEFORE editing a high-impact file.",
    input_schema: {
      type: "object" as const,
      properties: {
        file_path: {
          type: "string",
          description: "Path relative to project root (e.g. 'src/utils.ts'). Omit to auto-detect from git.",
        },
        max_depth: {
          type: "number",
          description: "Max depth for transitive dependents (-1 = unlimited)",
        },
      },
      required: ["file_path"],
    },
  },
  {
    name: "clarte_test_map",
    description:
      "Given a list of files you have changed, get the exact test files to run ordered by priority. " +
      "Includes direct tests, tests for downstream dependents, and flags untested files. " +
      "Call this AFTER making changes, BEFORE running tests.",
    input_schema: {
      type: "object" as const,
      properties: {
        changed_files: {
          type: "array",
          items: { type: "string" },
          description: "Paths of changed files relative to project root. Omit to auto-detect from git.",
        },
      },
      required: ["changed_files"],
    },
  },
  {
    name: "clarte_hidden_couplings",
    description:
      "Find non-obvious coupling for a file: tight coupling (many shared exports), " +
      "temporal co-change (files that change together without import edges), and cross-layer violations. " +
      "Call this when planning a change that might have unexpected ripple effects.",
    input_schema: {
      type: "object" as const,
      properties: {
        file_path: {
          type: "string",
          description: "Path relative to project root",
        },
      },
      required: ["file_path"],
    },
  },
  {
    name: "clarte_check_change",
    description:
      "Check if adding a dependency between two files would cause problems: " +
      "circular imports, layer violations, or instability spikes. " +
      "Call this BEFORE adding a new import statement.",
    input_schema: {
      type: "object" as const,
      properties: {
        from_file: {
          type: "string",
          description: "File that would contain the new import (e.g. 'src/cache.ts')",
        },
        to_file: {
          type: "string",
          description: "File being imported (e.g. 'src/utils.ts')",
        },
      },
      required: ["from_file", "to_file"],
    },
  },
];

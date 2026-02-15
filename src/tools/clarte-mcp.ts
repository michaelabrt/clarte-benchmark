import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import type { ToolExecutionResult } from "../types.js";

// Inline the tool handlers to avoid a build-time dependency on clarte.
// These are lightweight: normalize path, look up file, BFS, format.
// We load graph.json once per call (it's <200KB, <1ms).

interface PersistedGraph {
  files: Record<string, FileRecord>;
  edges: Array<{ from: string; to: string; importedNames: string[] }>;
  communities: Array<{ id: number; files: string[]; label: string }>;
  changeCoupling: Array<{ fileA: string; fileB: string; confidence: number; coChangeCount: number }>;
  structuralMismatches: Array<{
    fileA: string;
    fileB: string;
    graphDistance: number;
    coChangeConfidence: number;
    coChangeCount: number;
  }>;
}

interface FileRecord {
  role: string | null;
  betweenness: number;
  instability: number | null;
  isChokepoint: boolean;
  separatesComponents: number;
  isCrossCutting: boolean;
  layerSpread: number;
  layers: string[];
  testFiles: string[];
  communityId: number | null;
}

const TEST_PATTERNS = [/\.(test|spec)\.[jt]sx?$/, /__tests__\//, /_test\.go$/, /_test\.py$/];
function isTestFile(p: string): boolean {
  return TEST_PATTERNS.some((r) => r.test(p));
}

async function loadGraph(workDir: string): Promise<PersistedGraph | null> {
  try {
    const raw = await readFile(join(workDir, ".clarte", "graph.json"), "utf-8");
    return JSON.parse(raw) as PersistedGraph;
  } catch {
    return null;
  }
}

function normalizePath(p: string): string {
  return p.replace(/^\.\//, "").replace(/\\/g, "/");
}

function buildReverseAdj(graph: PersistedGraph): Map<string, string[]> {
  const rev = new Map<string, string[]>();
  for (const e of graph.edges) {
    let arr = rev.get(e.to);
    if (!arr) {
      arr = [];
      rev.set(e.to, arr);
    }
    arr.push(e.from);
  }
  return rev;
}

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

// ── clarte_inspect ──

function handleInspect(graph: PersistedGraph, filePath: string): string {
  const norm = normalizePath(filePath);
  const file = graph.files[norm];
  if (!file) return `file not found in analysis graph: ${norm}`;

  const rev = buildReverseAdj(graph);
  const directTests = new Set(file.testFiles);

  // Transitive integration tests (BFS through reverse edges)
  const integrationTests: string[] = [];
  const visited = new Set<string>([norm]);
  const queue: Array<{ f: string; d: number }> = [];
  for (const imp of rev.get(norm) ?? []) queue.push({ f: imp, d: 1 });
  while (queue.length > 0 && integrationTests.length < 5) {
    const { f, d } = queue.shift()!;
    if (visited.has(f) || d > 10) continue;
    visited.add(f);
    if (isTestFile(f) && !directTests.has(f)) integrationTests.push(f);
    for (const next of rev.get(f) ?? []) {
      if (!visited.has(next)) queue.push({ f: next, d: d + 1 });
    }
  }

  // Co-change
  const coChange = graph.changeCoupling
    .filter((c) => c.fileA === norm || c.fileB === norm)
    .map((c) => ({ file: c.fileA === norm ? c.fileB : c.fileA, confidence: c.confidence }))
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);

  // Community
  let communityLabel: string | undefined;
  if (file.communityId !== null) {
    const comm = graph.communities.find((c) => c.id === file.communityId);
    if (comm) communityLabel = `${comm.label} (id:${comm.id})`;
  }

  const lines: string[] = [];
  const roleParts = [`role: ${file.role ?? "Leaf"}`, `betweenness: ${pct(file.betweenness)}`];
  if (file.instability !== null) roleParts.push(`instability: ${pct(file.instability)}`);
  lines.push(roleParts.join(" | "));

  if (file.isChokepoint) lines.push(`chokepoint: separates ${file.separatesComponents} components`);
  if (integrationTests.length > 0) lines.push(`integration-tests: ${integrationTests.join(" | ")}`);
  if (coChange.length > 0) lines.push(`cochange: ${coChange.map((c) => `${c.file} (${pct(c.confidence)})`).join(" | ")}`);
  if (communityLabel) lines.push(`community: ${communityLabel}`);
  if (file.isCrossCutting) lines.push(`cross-cutting: ${file.layers.join(", ")} (${file.layerSpread} layers)`);

  return lines.join("\n");
}

// ── clarte_impact ──

function handleImpact(graph: PersistedGraph, changedFiles: string[]): string {
  const normalized = changedFiles.map(normalizePath);
  const valid = normalized.filter((f) => graph.files[f]);
  if (valid.length === 0) return `no changed files found in analysis graph: ${normalized.join(", ")}`;

  const rev = buildReverseAdj(graph);

  // Collect direct tests for all changed files
  const allDirectTests = new Set<string>();
  for (const f of valid) {
    for (const t of graph.files[f]!.testFiles) allDirectTests.add(t);
  }

  // Transitive integration tests
  const transitiveTests = new Map<string, string>();
  for (const changed of valid) {
    const visited = new Set<string>([changed]);
    const queue: Array<{ f: string; d: number; hop: string | null }> = [];
    for (const imp of rev.get(changed) ?? []) queue.push({ f: imp, d: 1, hop: imp });
    while (queue.length > 0) {
      const { f, d, hop } = queue.shift()!;
      if (visited.has(f) || d > 10) continue;
      visited.add(f);
      if (isTestFile(f) && !allDirectTests.has(f) && !transitiveTests.has(f)) {
        transitiveTests.set(f, hop!);
      }
      for (const next of rev.get(f) ?? []) {
        if (!visited.has(next)) queue.push({ f: next, d: d + 1, hop });
      }
    }
  }

  // Transitive reach
  const directDeps = new Set<string>();
  const allReached = new Set<string>(valid);
  for (const changed of valid) {
    for (const dep of rev.get(changed) ?? []) {
      directDeps.add(dep);
      allReached.add(dep);
    }
  }
  const bfsQueue = [...directDeps];
  const bfsVisited = new Set(allReached);
  while (bfsQueue.length > 0) {
    const cur = bfsQueue.shift()!;
    for (const next of rev.get(cur) ?? []) {
      if (!bfsVisited.has(next)) {
        bfsVisited.add(next);
        allReached.add(next);
        bfsQueue.push(next);
      }
    }
  }
  const transitiveReach = Math.max(0, allReached.size - valid.length - directDeps.size);

  // Hidden co-change
  const hiddenCoChange = graph.structuralMismatches
    .filter((m) => valid.includes(m.fileA) || valid.includes(m.fileB))
    .map((m) => ({
      file: valid.includes(m.fileA) ? m.fileB : m.fileA,
      confidence: m.coChangeConfidence,
      coChangeCount: m.coChangeCount,
    }))
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);

  // Risk
  let maxScore = 0;
  let maxFile = valid[0];
  let reasons: string[] = [];
  for (const f of valid) {
    const file = graph.files[f];
    if (!file) continue;
    let score = 0;
    const r: string[] = [];
    score += file.betweenness * 0.4;
    if (file.betweenness > 0.3) r.push(`flow bottleneck (betweenness: ${pct(file.betweenness)})`);
    if (file.isChokepoint) { score += 0.3; r.push(`chokepoint`); }
    if (file.role === "Foundation") { score += 0.2; r.push("Foundation"); }
    else if (file.role === "Bridge") { score += 0.1; r.push("Bridge"); }
    if (file.instability !== null && file.instability > 0.8) { score += 0.1; r.push("high instability"); }
    if (score > maxScore) { maxScore = score; maxFile = f; reasons = r; }
  }
  const riskLevel = maxScore >= 0.5 ? "high" : maxScore >= 0.25 ? "medium" : "low";
  const riskReason = reasons.length > 0 ? `${maxFile}: ${reasons.join(" + ")}` : `${maxFile}: no elevated risk factors`;

  // Community crossing
  const communityIds = new Set<number>();
  for (const f of valid) {
    const cid = graph.files[f]!.communityId;
    if (cid !== null) communityIds.add(cid);
  }

  const lines: string[] = [];
  const tests = [...transitiveTests.entries()].slice(0, 5);
  if (tests.length > 0) {
    lines.push(`integration-tests: ${tests.map(([f, via]) => `${f} (transitive via ${via})`).join(" | ")}`);
  }
  lines.push(`risk: ${riskLevel} -- ${riskReason}`);
  if (transitiveReach > 0) lines.push(`transitive-reach: ${transitiveReach} files beyond direct dependents`);
  if (hiddenCoChange.length > 0) {
    lines.push(`hidden-cochange: ${hiddenCoChange.map((h) => `${h.file} (${pct(h.confidence)}, ${h.coChangeCount} co-changes, no import path)`).join(" | ")}`);
  }
  if (communityIds.size > 1) {
    const labels = [...communityIds]
      .map((id) => graph.communities.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => !!c)
      .map((c) => c.label);
    lines.push(`community-crossing: changes span ${labels.join(", ")} (${labels.length} communities)`);
  }

  return lines.join("\n");
}

// ── Tool definitions & executors ──

export const MCP_TOOL_DEFINITIONS: Anthropic.Tool[] = [
  {
    name: "clarte_inspect",
    description:
      "Graph-derived context for a source file: role, instability, integration tests, co-change partners, chokepoint status, betweenness, community. Returns insights impossible for grep/read to compute.",
    input_schema: {
      type: "object" as const,
      properties: {
        file: {
          type: "string",
          description: "Relative path to the source file",
        },
      },
      required: ["file"],
    },
  },
  {
    name: "clarte_impact",
    description:
      "After changing files, returns graph-exclusive effects grep cannot find: transitive integration tests, hidden co-change partners, risk assessment, community-crossing analysis.",
    input_schema: {
      type: "object" as const,
      properties: {
        files: {
          type: "array",
          items: { type: "string" },
          description: "Relative paths to changed files (1-10)",
          minItems: 1,
          maxItems: 10,
        },
      },
      required: ["files"],
    },
  },
];

export async function executeInspect(
  workspaceDir: string,
  input: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const start = performance.now();
  const graph = await loadGraph(workspaceDir);
  if (!graph) {
    return {
      output: "no analysis graph found. Run npx clarte to generate.",
      record: {
        tool: "clarte_inspect",
        category: "exploration",
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }
  const result = handleInspect(graph, input.file as string);
  return {
    output: result,
    record: {
      tool: "clarte_inspect",
      category: "exploration",
      durationMs: performance.now() - start,
      success: !result.startsWith("file not found"),
      timestamp: Date.now(),
    },
  };
}

export async function executeImpact(
  workspaceDir: string,
  input: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const start = performance.now();
  const graph = await loadGraph(workspaceDir);
  if (!graph) {
    return {
      output: "no analysis graph found. Run npx clarte to generate.",
      record: {
        tool: "clarte_impact",
        category: "exploration",
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }
  const result = handleImpact(graph, input.files as string[]);
  return {
    output: result,
    record: {
      tool: "clarte_impact",
      category: "exploration",
      durationMs: performance.now() - start,
      success: !result.startsWith("no changed files"),
      timestamp: Date.now(),
    },
  };
}

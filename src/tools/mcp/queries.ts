/**
 * Query functions for the clarte analysis graph.
 * Copied from clarte's src/mcp/queries.ts.
 */
import type { AnalysisGraph, FileNode } from "./types.js";

// ── Blast Radius ────────────────────────────────────────────────────

export interface BlastRadiusResult {
  file: string;
  node: FileNode | null;
  directDependents: string[];
  transitiveDependents: string[];
  coChangePartners: Array<{
    file: string;
    confidence: number;
    coChangeCount: number;
    hasImportEdge: boolean;
  }>;
  lagCouplingPartners: Array<{
    file: string;
    lagScore: number;
    sameCommitCount: number;
  }>;
  changeImpactPredictions: Array<{ file: string; score: number }>;
  testsToRun: string[];
  riskFactors: string[];
}

/**
 * Compute the full blast radius of modifying a file.
 * Returns all direct/transitive dependents, co-change partners, and tests.
 */
export function getBlastRadius(graph: AnalysisGraph, filePath: string, maxDepth = -1): BlastRadiusResult {
  const node = graph.files[filePath] ?? null;

  // BFS for transitive dependents
  const directDependents = graph.importedBy[filePath] ?? [];
  const transitiveDependents: string[] = [];
  const visited = new Set<string>([filePath]);
  const queue: Array<{ file: string; depth: number }> = directDependents.map((f) => ({ file: f, depth: 1 }));

  while (queue.length > 0) {
    const { file, depth } = queue.shift()!;
    if (visited.has(file)) continue;
    visited.add(file);
    if (!directDependents.includes(file)) {
      transitiveDependents.push(file);
    }
    if (maxDepth === -1 || depth < maxDepth) {
      const next = graph.importedBy[file] ?? [];
      for (const n of next) {
        if (!visited.has(n)) queue.push({ file: n, depth: depth + 1 });
      }
    }
  }

  // Co-change partners
  const coChangePartners: BlastRadiusResult["coChangePartners"] = [];
  for (const coupling of graph.changeCoupling) {
    const partner = coupling.fileA === filePath ? coupling.fileB : coupling.fileB === filePath ? coupling.fileA : null;
    if (partner) {
      const hasImportEdge =
        (graph.imports[filePath]?.includes(partner) ?? false) || (graph.imports[partner]?.includes(filePath) ?? false);
      coChangePartners.push({
        file: partner,
        confidence: coupling.confidence,
        coChangeCount: coupling.coChangeCount,
        hasImportEdge,
      });
    }
  }
  // Also add structural mismatches
  for (const m of graph.structuralMismatches) {
    const partner = m.fileA === filePath ? m.fileB : m.fileB === filePath ? m.fileA : null;
    if (partner && !coChangePartners.some((c) => c.file === partner)) {
      coChangePartners.push({
        file: partner,
        confidence: m.coChangeConfidence,
        coChangeCount: m.coChangeCount,
        hasImportEdge: false,
      });
    }
  }
  coChangePartners.sort((a, b) => b.confidence - a.confidence);

  // Tests to run
  const testsToRun = new Set<string>();
  const directTests = graph.testMapping[filePath] ?? [];
  for (const t of directTests) testsToRun.add(t);
  for (const dep of directDependents) {
    const depTests = graph.testMapping[dep] ?? [];
    for (const t of depTests) testsToRun.add(t);
  }

  // Lag coupling partners
  const lagCouplingPartners: BlastRadiusResult["lagCouplingPartners"] = [];
  for (const lc of graph.lagCouplings ?? []) {
    const partner = lc.fileA === filePath ? lc.fileB : lc.fileB === filePath ? lc.fileA : null;
    if (partner) {
      lagCouplingPartners.push({
        file: partner,
        lagScore: lc.lagScore,
        sameCommitCount: lc.sameCommitCount,
      });
    }
  }
  lagCouplingPartners.sort((a, b) => b.lagScore - a.lagScore);

  // Change impact predictions
  const changeImpactPredictions: BlastRadiusResult["changeImpactPredictions"] = graph.changeImpact?.[filePath] ?? [];

  // Risk factors
  const riskFactors: string[] = [];
  if (node) {
    if (node.isChokepoint) riskFactors.push(`Chokepoint (separates ${node.separatesComponents} components)`);
    if (node.betweenness > 0.1) riskFactors.push(`Flow bottleneck (betweenness: ${node.betweenness.toFixed(2)})`);
    if (node.importedByCount >= 5) riskFactors.push(`Foundation file (imported by ${node.importedByCount} files)`);
    if (!node.hasTests) riskFactors.push("No test coverage");
    if (node.isCrossCutting) riskFactors.push(`Cross-cutting (spans ${node.layerSpread} layers)`);
    if (node.instability !== null && node.instability > 0.8)
      riskFactors.push(`High instability (${node.instability.toFixed(2)})`);
  }

  return {
    file: filePath,
    node,
    directDependents,
    transitiveDependents,
    coChangePartners,
    lagCouplingPartners,
    changeImpactPredictions,
    testsToRun: [...testsToRun],
    riskFactors,
  };
}

/**
 * Merge multiple blast radius results into a single combined result.
 */
export function mergeBlastRadiusResults(results: BlastRadiusResult[]): BlastRadiusResult {
  if (results.length === 0) {
    return {
      file: "(no files)",
      node: null,
      directDependents: [],
      transitiveDependents: [],
      coChangePartners: [],
      lagCouplingPartners: [],
      changeImpactPredictions: [],
      testsToRun: [],
      riskFactors: [],
    };
  }
  if (results.length === 1) return results[0]!;

  const changedFiles = new Set(results.map((r) => r.file));
  const directDeps = new Set<string>();
  const transitiveDeps = new Set<string>();
  const tests = new Set<string>();
  const riskFactors = new Set<string>();
  const coChangeMap = new Map<string, BlastRadiusResult["coChangePartners"][number]>();
  const lagMap = new Map<string, BlastRadiusResult["lagCouplingPartners"][number]>();
  const impactMap = new Map<string, number>();

  for (const r of results) {
    for (const d of r.directDependents) {
      if (!changedFiles.has(d)) directDeps.add(d);
    }
    for (const d of r.transitiveDependents) {
      if (!changedFiles.has(d)) transitiveDeps.add(d);
    }
    for (const t of r.testsToRun) tests.add(t);
    for (const rf of r.riskFactors) riskFactors.add(rf);

    for (const c of r.coChangePartners) {
      if (!changedFiles.has(c.file)) {
        const existing = coChangeMap.get(c.file);
        if (!existing || c.confidence > existing.confidence) coChangeMap.set(c.file, c);
      }
    }
    for (const l of r.lagCouplingPartners) {
      if (!changedFiles.has(l.file)) {
        const existing = lagMap.get(l.file);
        if (!existing || l.lagScore > existing.lagScore) lagMap.set(l.file, l);
      }
    }
    for (const p of r.changeImpactPredictions) {
      const existing = impactMap.get(p.file) ?? 0;
      if (p.score > existing) impactMap.set(p.file, p.score);
    }
  }

  // Remove transitive deps that are also direct deps
  for (const d of directDeps) transitiveDeps.delete(d);

  return {
    file: results.map((r) => r.file).join(", "),
    node: null,
    directDependents: [...directDeps],
    transitiveDependents: [...transitiveDeps],
    coChangePartners: [...coChangeMap.values()].sort((a, b) => b.confidence - a.confidence),
    lagCouplingPartners: [...lagMap.values()].sort((a, b) => b.lagScore - a.lagScore),
    changeImpactPredictions: [...impactMap.entries()]
      .map(([file, score]) => ({ file, score }))
      .sort((a, b) => b.score - a.score),
    testsToRun: [...tests],
    riskFactors: [...riskFactors],
  };
}

// ── Test Map ────────────────────────────────────────────────────────

export interface TestMapResult {
  mustRun: Array<{ testFile: string; coversFile: string }>;
  shouldRun: Array<{ testFile: string; reason: string }>;
  noTestCoverage: Array<{ file: string; importedByCount: number }>;
  suggestedCommand: string | null;
}

/**
 * Given a list of changed files, return the exact test files to run.
 */
export function getTestMap(graph: AnalysisGraph, changedFiles: string[]): TestMapResult {
  const changedSet = new Set(changedFiles);
  const mustRunTests = new Map<string, string>(); // testFile -> coversFile
  const shouldRunTests = new Map<string, string>(); // testFile -> reason
  const noTestCoverage: TestMapResult["noTestCoverage"] = [];

  for (const file of changedFiles) {
    const tests = graph.testMapping[file] ?? [];
    if (tests.length === 0) {
      const node = graph.files[file];
      if (node && graph.untestedFiles.includes(file)) {
        noTestCoverage.push({ file, importedByCount: node.importedByCount });
      }
      continue;
    }
    for (const t of tests) {
      if (!mustRunTests.has(t)) mustRunTests.set(t, file);
    }
  }

  // Tests for files that import changed files (should-run)
  for (const file of changedFiles) {
    const dependents = graph.importedBy[file] ?? [];
    for (const dep of dependents) {
      if (changedSet.has(dep)) continue;
      const depTests = graph.testMapping[dep] ?? [];
      for (const t of depTests) {
        if (!mustRunTests.has(t) && !shouldRunTests.has(t)) {
          shouldRunTests.set(t, `imports ${file} which was modified`);
        }
      }
    }
  }

  const allTests = [...mustRunTests.keys(), ...shouldRunTests.keys()];
  const suggestedCommand = allTests.length > 0 ? `npx vitest run ${allTests.join(" ")}` : null;

  return {
    mustRun: [...mustRunTests.entries()].map(([testFile, coversFile]) => ({ testFile, coversFile })),
    shouldRun: [...shouldRunTests.entries()].map(([testFile, reason]) => ({ testFile, reason })),
    noTestCoverage,
    suggestedCommand,
  };
}

// ── Hidden Couplings ────────────────────────────────────────────────

export interface HiddenCouplingsResult {
  file: string;
  tightCoupling: Array<{
    otherFile: string;
    importedNames: number;
    direction: "imports" | "imported-by";
  }>;
  coChangePartners: Array<{
    file: string;
    confidence: number;
    coChangeCount: number;
    hasImportEdge: boolean;
  }>;
  crossLayerImports: {
    isCrossCutting: boolean;
    layerSpread: number;
    layers: string[];
  };
  layerViolations: Array<{
    from: string;
    to: string;
    fromLayer: string;
    toLayer: string;
  }>;
  circularDeps: Array<{
    chain: string[];
    severity?: number;
    breakHint?: string;
  }>;
}

/**
 * Find non-obvious coupling for a file.
 */
export function getHiddenCouplings(graph: AnalysisGraph, filePath: string): HiddenCouplingsResult {
  const node = graph.files[filePath];

  // Tight coupling
  const tightCoupling: HiddenCouplingsResult["tightCoupling"] = [];
  for (const tc of graph.tightCouplings) {
    if (tc.from === filePath) {
      tightCoupling.push({ otherFile: tc.to, importedNames: tc.importedNames, direction: "imports" });
    } else if (tc.to === filePath) {
      tightCoupling.push({ otherFile: tc.from, importedNames: tc.importedNames, direction: "imported-by" });
    }
  }
  tightCoupling.sort((a, b) => b.importedNames - a.importedNames);

  // Co-change partners (especially hidden ones)
  const coChangePartners: HiddenCouplingsResult["coChangePartners"] = [];
  for (const coupling of graph.changeCoupling) {
    const partner = coupling.fileA === filePath ? coupling.fileB : coupling.fileB === filePath ? coupling.fileA : null;
    if (partner) {
      const hasImportEdge =
        (graph.imports[filePath]?.includes(partner) ?? false) || (graph.imports[partner]?.includes(filePath) ?? false);
      coChangePartners.push({
        file: partner,
        confidence: coupling.confidence,
        coChangeCount: coupling.coChangeCount,
        hasImportEdge,
      });
    }
  }
  for (const m of graph.structuralMismatches) {
    const partner = m.fileA === filePath ? m.fileB : m.fileB === filePath ? m.fileA : null;
    if (partner && !coChangePartners.some((c) => c.file === partner)) {
      coChangePartners.push({
        file: partner,
        confidence: m.coChangeConfidence,
        coChangeCount: m.coChangeCount,
        hasImportEdge: false,
      });
    }
  }
  coChangePartners.sort((a, b) => b.confidence - a.confidence);

  // Cross-layer
  const crossLayerImports = {
    isCrossCutting: node?.isCrossCutting ?? false,
    layerSpread: node?.layerSpread ?? 0,
    layers: node?.layers ?? [],
  };

  // Layer violations filtered to this file
  const layerViolations: HiddenCouplingsResult["layerViolations"] = [];
  for (const v of graph.layerViolations ?? []) {
    if (v.from === filePath || v.to === filePath) {
      layerViolations.push({
        from: v.from,
        to: v.to,
        fromLayer: v.fromLayer,
        toLayer: v.toLayer,
      });
    }
  }

  // Circular dependencies involving this file
  const circularDeps: HiddenCouplingsResult["circularDeps"] = [];
  for (const cd of graph.circularDeps ?? []) {
    if (cd.chain.includes(filePath)) {
      circularDeps.push({
        chain: cd.chain,
        severity: cd.severity,
        breakHint: cd.breakHint,
      });
    }
  }

  return {
    file: filePath,
    tightCoupling,
    coChangePartners,
    crossLayerImports,
    layerViolations,
    circularDeps,
  };
}

// ── Check Change ──────────────────────────────────────────────────────

export interface CheckChangeResult {
  fromFile: string;
  toFile: string;
  existingEdge: boolean;
  issues: CheckChangeIssue[];
}

export type CheckChangeIssue =
  | { type: "cycle"; chain: string[] }
  | { type: "layer_violation"; fromLayer: string; toLayer: string }
  | { type: "instability_increase"; currentInstability: number; newInstability: number };

/**
 * Check if adding an import from `fromFile` to `toFile` would cause problems.
 */
export function checkChange(graph: AnalysisGraph, fromFile: string, toFile: string): CheckChangeResult {
  const issues: CheckChangeIssue[] = [];

  const existingEdge = graph.imports[fromFile]?.includes(toFile) ?? false;
  if (existingEdge) {
    return { fromFile, toFile, existingEdge: true, issues: [] };
  }

  const cycleChain = detectCycle(graph, fromFile, toFile);
  if (cycleChain) {
    issues.push({ type: "cycle", chain: cycleChain });
  }

  const layerViolation = detectLayerViolation(graph, fromFile, toFile);
  if (layerViolation) {
    issues.push(layerViolation);
  }

  const instabilityIssue = detectInstabilityIncrease(graph, fromFile);
  if (instabilityIssue) {
    issues.push(instabilityIssue);
  }

  return { fromFile, toFile, existingEdge: false, issues };
}

function detectCycle(graph: AnalysisGraph, fromFile: string, toFile: string): string[] | null {
  const visited = new Set<string>();
  const stack: Array<{ file: string; path: string[] }> = [{ file: toFile, path: [toFile] }];

  while (stack.length > 0) {
    const { file, path } = stack.pop()!;
    if (file === fromFile) {
      return path;
    }
    if (visited.has(file)) continue;
    visited.add(file);

    const deps = graph.imports[file] ?? [];
    for (const dep of deps) {
      if (!visited.has(dep)) {
        stack.push({ file: dep, path: [...path, dep] });
      }
    }
  }

  return null;
}

function detectLayerViolation(graph: AnalysisGraph, fromFile: string, toFile: string): CheckChangeIssue | null {
  const layers = graph.layers ?? [];
  const edges = graph.layerEdges ?? [];

  if (layers.length < 2 || edges.length === 0) return null;

  let fromLayer: string | null = null;
  let toLayer: string | null = null;
  for (const layer of layers) {
    if (layer.files.includes(fromFile)) fromLayer = layer.name;
    if (layer.files.includes(toFile)) toLayer = layer.name;
  }

  if (!fromLayer || !toLayer || fromLayer === toLayer) return null;

  const layerRanks = computeLayerRanks(layers, edges);
  const fromRank = layerRanks.get(fromLayer);
  const toRank = layerRanks.get(toLayer);

  if (fromRank === undefined || toRank === undefined) return null;

  if (fromRank < toRank) {
    return { type: "layer_violation", fromLayer, toLayer };
  }

  return null;
}

function computeLayerRanks(layers: AnalysisGraph["layers"], edges: AnalysisGraph["layerEdges"]): Map<string, number> {
  const ranks = new Map<string, number>();
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const layer of layers) {
    inDegree.set(layer.name, 0);
    adjacency.set(layer.name, []);
  }

  for (const edge of edges) {
    adjacency.get(edge.from)?.push(edge.to);
    inDegree.set(edge.to, (inDegree.get(edge.to) ?? 0) + 1);
  }

  // Kahn's algorithm for topological sort
  const queue: string[] = [];
  for (const [name, deg] of inDegree) {
    if (deg === 0) queue.push(name);
  }

  let rank = 0;
  while (queue.length > 0) {
    const batch = [...queue];
    queue.length = 0;
    for (const name of batch) {
      ranks.set(name, rank);
      for (const dep of adjacency.get(name) ?? []) {
        const newDeg = (inDegree.get(dep) ?? 1) - 1;
        inDegree.set(dep, newDeg);
        if (newDeg === 0) queue.push(dep);
      }
    }
    rank++;
  }

  return ranks;
}

function detectInstabilityIncrease(graph: AnalysisGraph, fromFile: string): CheckChangeIssue | null {
  const node = graph.files[fromFile];
  if (!node || node.instability === null) return null;

  const currentInstability = node.instability;
  const newImportsCount = node.importsCount + 1;
  const newInstability = newImportsCount / (node.importedByCount + newImportsCount);

  if (newInstability >= 0.8 && newInstability - currentInstability >= 0.05) {
    return {
      type: "instability_increase",
      currentInstability,
      newInstability,
    };
  }

  return null;
}

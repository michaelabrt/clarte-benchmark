/**
 * Formatters for MCP query results.
 * Copied from clarte's src/mcp/formatters.ts.
 */
import type { BlastRadiusResult, TestMapResult, HiddenCouplingsResult, CheckChangeResult } from "./queries.js";

export function formatBlastRadius(result: BlastRadiusResult): string {
  const lines: string[] = [`## Blast Radius for ${result.file}`, ""];

  if (result.node) {
    const { node } = result;
    const parts = [`Role: ${node.role ?? "unknown"}`, `Imported by: ${node.importedByCount} files`];
    if (node.instability !== null) parts.push(`Instability: ${node.instability.toFixed(2)}`);
    lines.push(parts.join(" | "), "");
  }

  // Direct dependents
  if (result.directDependents.length > 0) {
    lines.push(`### Direct Dependents (${result.directDependents.length} files)`);
    for (const d of result.directDependents.slice(0, 20)) {
      lines.push(`- ${d}`);
    }
    if (result.directDependents.length > 20) {
      lines.push(`- ... and ${result.directDependents.length - 20} more`);
    }
    lines.push("");
  }

  // Transitive dependents
  if (result.transitiveDependents.length > 0) {
    lines.push(`### Transitive Dependents (${result.transitiveDependents.length} files)`);
    for (const d of result.transitiveDependents.slice(0, 15)) {
      lines.push(`- ${d}`);
    }
    if (result.transitiveDependents.length > 15) {
      lines.push(`- ... and ${result.transitiveDependents.length - 15} more`);
    }
    lines.push("");
  }

  // Co-change partners
  if (result.coChangePartners.length > 0) {
    lines.push("### Co-change Partners");
    for (const c of result.coChangePartners.slice(0, 10)) {
      const hidden = c.hasImportEdge ? "" : " (no import edge)";
      lines.push(
        `- ${c.file} (${c.coChangeCount} co-changes, ${(c.confidence * 100).toFixed(0)}% confidence${hidden})`,
      );
    }
    lines.push("");
  }

  // Reactive co-changes (lag coupling)
  if (result.lagCouplingPartners.length > 0) {
    lines.push("### Reactive Co-changes (lag coupling)");
    for (const l of result.lagCouplingPartners.slice(0, 10)) {
      lines.push(`- ${l.file} (lag score: ${l.lagScore.toFixed(2)}, ${l.sameCommitCount} same-commit changes)`);
    }
    lines.push("");
  }

  // Change impact predictions
  if (result.changeImpactPredictions.length > 0) {
    lines.push("### Predicted Impact");
    for (const p of result.changeImpactPredictions.slice(0, 10)) {
      lines.push(`- ${p.file} (score: ${p.score.toFixed(2)})`);
    }
    lines.push("");
  }

  // Tests to run
  if (result.testsToRun.length > 0) {
    lines.push("### Tests to Run");
    for (const t of result.testsToRun) {
      lines.push(`- ${t}`);
    }
    lines.push("");
  }

  // Risk factors
  if (result.riskFactors.length > 0) {
    lines.push("### Risk Factors");
    for (const r of result.riskFactors) {
      lines.push(`- ${r}`);
    }
    lines.push("");
  }

  if (result.directDependents.length === 0 && result.coChangePartners.length === 0) {
    lines.push("This file has no known dependents or co-change partners. Low blast radius.", "");
  }

  return lines.join("\n");
}

export function formatTestMap(result: TestMapResult): string {
  const lines: string[] = [
    `## Test Map for ${result.mustRun.length + result.shouldRun.length + result.noTestCoverage.length} changed files`,
    "",
  ];

  if (result.mustRun.length > 0) {
    lines.push("### Must Run (direct test coverage)");
    for (const t of result.mustRun) {
      lines.push(`- ${t.testFile} → covers ${t.coversFile}`);
    }
    lines.push("");
  }

  if (result.shouldRun.length > 0) {
    lines.push("### Should Run (tests for files that import your changes)");
    for (const t of result.shouldRun) {
      lines.push(`- ${t.testFile} → ${t.reason}`);
    }
    lines.push("");
  }

  if (result.noTestCoverage.length > 0) {
    lines.push("### No Test Coverage");
    for (const f of result.noTestCoverage) {
      lines.push(`- ${f.file} (imported by ${f.importedByCount} files)`);
    }
    lines.push("");
  }

  if (result.suggestedCommand) {
    lines.push("### Suggested Command");
    lines.push("```");
    lines.push(result.suggestedCommand);
    lines.push("```");
    lines.push("");
  }

  if (result.mustRun.length === 0 && result.shouldRun.length === 0 && result.noTestCoverage.length === 0) {
    lines.push("No test mapping data available for the given files.", "");
  }

  return lines.join("\n");
}

export function formatHiddenCouplings(result: HiddenCouplingsResult): string {
  const lines: string[] = [`## Hidden Couplings for ${result.file}`, ""];

  if (result.tightCoupling.length > 0) {
    lines.push("### Tight Coupling (many shared exports)");
    for (const tc of result.tightCoupling.slice(0, 10)) {
      const dir = tc.direction === "imports" ? "imports" : "is imported by";
      lines.push(`- ${tc.otherFile} ${dir} ${tc.importedNames} names`);
    }
    lines.push("→ Changes to shared exports will cascade to these files", "");
  }

  // Separate hidden vs structural co-change partners
  const hidden = result.coChangePartners.filter((c) => !c.hasImportEdge);
  const structural = result.coChangePartners.filter((c) => c.hasImportEdge);

  if (hidden.length > 0) {
    lines.push("### Hidden Co-change Partners (no import edge, but change together)");
    for (const c of hidden.slice(0, 10)) {
      lines.push(`- ${c.file} (${c.coChangeCount} co-changes, ${(c.confidence * 100).toFixed(0)}% confidence)`);
    }
    lines.push("");
  }

  if (structural.length > 0) {
    lines.push("### Structural Co-change Partners (import edge + change together)");
    for (const c of structural.slice(0, 10)) {
      lines.push(`- ${c.file} (${c.coChangeCount} co-changes, ${(c.confidence * 100).toFixed(0)}% confidence)`);
    }
    lines.push("");
  }

  if (result.crossLayerImports.isCrossCutting) {
    lines.push("### Cross-Layer Imports");
    lines.push(
      `This file is imported from ${result.crossLayerImports.layerSpread} layers: ${result.crossLayerImports.layers.join(", ")}`,
    );
    lines.push("→ Changes here have cross-cutting blast radius", "");
  }

  // Layer violations
  if (result.layerViolations.length > 0) {
    lines.push("### Layer Violations");
    for (const v of result.layerViolations) {
      lines.push(`- ${v.from} (${v.fromLayer}) -> ${v.to} (${v.toLayer})`);
    }
    lines.push("");
  }

  // Circular dependencies
  if (result.circularDeps.length > 0) {
    lines.push("### Circular Dependencies");
    for (const cd of result.circularDeps) {
      lines.push(`- ${cd.chain.join(" -> ")}`);
      if (cd.severity !== undefined) lines.push(`  Severity: ${cd.severity.toFixed(2)}`);
      if (cd.breakHint) lines.push(`  Suggestion: ${cd.breakHint}`);
    }
    lines.push("");
  }

  if (
    result.tightCoupling.length === 0 &&
    result.coChangePartners.length === 0 &&
    !result.crossLayerImports.isCrossCutting &&
    result.layerViolations.length === 0 &&
    result.circularDeps.length === 0
  ) {
    lines.push("No hidden couplings found for this file.", "");
  }

  return lines.join("\n");
}

export function formatCheckChange(result: CheckChangeResult): string {
  const lines: string[] = [`## Check Change: ${result.fromFile} -> ${result.toFile}`, ""];

  if (result.existingEdge) {
    lines.push("This import already exists. No new issues introduced.", "");
    return lines.join("\n");
  }

  if (result.issues.length === 0) {
    lines.push("No issues detected. This dependency looks safe to add.", "");
    return lines.join("\n");
  }

  for (const issue of result.issues) {
    switch (issue.type) {
      case "cycle":
        lines.push("### Circular Import Detected");
        lines.push(`Adding this import would create a cycle: ${issue.chain.join(" -> ")}`);
        lines.push("");
        break;
      case "layer_violation":
        lines.push("### Layer Violation");
        lines.push(
          `${result.fromFile} is in layer "${issue.fromLayer}" which should not import from layer "${issue.toLayer}"`,
        );
        lines.push("");
        break;
      case "instability_increase":
        lines.push("### Instability Increase");
        lines.push(
          `${result.fromFile} instability would increase from ${issue.currentInstability.toFixed(2)} to ${issue.newInstability.toFixed(2)}`,
        );
        lines.push("");
        break;
    }
  }

  return lines.join("\n");
}

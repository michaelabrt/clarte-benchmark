/**
 * Standalone type definitions for the clarte analysis graph.
 * Copied from clarte's src/mcp/types.ts and src/types.ts
 * to avoid a circular dependency (benchmark -> clarte).
 */

export type FileRole = "Foundation" | "Orchestrator" | "Bridge" | "Utility" | "Leaf" | "Barrel";

export interface ChangeCoupling {
  fileA: string;
  fileB: string;
  coChangeCount: number;
  support: number;
  confidence: number;
  confidenceAB?: number;
  confidenceBA?: number;
}

export interface StructuralTemporalMismatch {
  fileA: string;
  fileB: string;
  graphDistance: number;
  coChangeConfidence: number;
  coChangeCount: number;
}

export interface TightCoupling {
  from: string;
  to: string;
  importedNames: number;
  names: string[];
}

export interface Chokepoint {
  file: string;
  separates: number;
  importedBy: number;
  dependents?: string[];
}

export interface CrossCuttingFile {
  file: string;
  totalImporters: number;
  layerSpread: number;
  layers: string[];
}

export interface LagCoupling {
  fileA: string;
  fileB: string;
  sameCommitCount: number;
  lagScore: number;
}

export interface CircularDependency {
  chain: string[];
  severity?: number;
  breakHint?: string;
}

export interface LayerViolation {
  from: string;
  to: string;
  fromLayer: string;
  toLayer: string;
}

export interface ArchitecturalLayer {
  name: string;
  files: string[];
  importedByLayers: number;
  dependsOn: string[];
}

export interface LayerEdge {
  from: string;
  to: string;
}

/**
 * Serializable snapshot of the full analysis graph.
 * Written to .clarte/graph.json during analysis.
 */
export interface AnalysisGraph {
  version: number;
  timestamp: string;
  projectRoot: string;

  /** All source files with their metrics */
  files: Record<string, FileNode>;

  /** Import edges (from -> to[]) */
  imports: Record<string, string[]>;

  /** Reverse import edges (to -> from[]) */
  importedBy: Record<string, string[]>;

  /** Articulation points */
  chokepoints: Chokepoint[];

  /** Cross-cutting files */
  crossCuttingFiles: CrossCuttingFile[];

  /** Tight coupling pairs */
  tightCouplings: TightCoupling[];

  /** Change coupling pairs */
  changeCoupling: ChangeCoupling[];

  /** Structural-temporal mismatches (hidden coupling) */
  structuralMismatches: StructuralTemporalMismatch[];

  /** Test mapping: source file -> test files */
  testMapping: Record<string, string[]>;

  /** Untested files */
  untestedFiles: string[];

  /** Lag couplings (reactive co-changes across commits) */
  lagCouplings: LagCoupling[];

  /** Circular dependency chains */
  circularDeps: CircularDependency[];

  /** Layer direction violations */
  layerViolations: LayerViolation[];

  /** Architectural layers with membership */
  layers: ArchitecturalLayer[];

  /** Topological layer ordering edges */
  layerEdges: LayerEdge[];

  /** Change impact predictions: file -> predicted affected files with scores */
  changeImpact: Record<string, Array<{ file: string; score: number }>>;
}

export interface FileNode {
  path: string;
  role: FileRole | null;
  authority: number;
  hubScore: number;
  betweenness: number;
  instability: number | null;
  importedByCount: number;
  importsCount: number;
  hasTests: boolean;
  testFiles: string[];
  isChokepoint: boolean;
  separatesComponents: number;
  isCrossCutting: boolean;
  layerSpread: number;
  layers: string[];
}

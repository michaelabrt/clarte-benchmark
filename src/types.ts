// ── Pricing & Tokens ──

export interface ModelPricing {
  /** Cost per million input tokens (USD) */
  inputPerMTok: number;
  /** Cost per million output tokens (USD) */
  outputPerMTok: number;
  /** Cost per million cache-write tokens (USD) */
  cacheWritePerMTok: number;
  /** Cost per million cache-read tokens (USD) */
  cacheReadPerMTok: number;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

// ── Tools ──

export type BaseToolName = "read" | "write" | "edit" | "glob" | "grep" | "bash";
export type ToolName = BaseToolName | "clarte_inspect" | "clarte_impact" | "skill";

export type ToolCategory = "exploration" | "editing" | "execution";

export interface ToolCallRecord {
  tool: ToolName;
  category: ToolCategory;
  durationMs: number;
  success: boolean;
  timestamp: number;
  /** Target file path for read/write/edit calls */
  targetPath?: string;
}

export interface ToolExecutionResult {
  output: string;
  record: ToolCallRecord;
}

export type ToolExecutor = (
  workspaceDir: string,
  input: Record<string, unknown>,
) => Promise<ToolExecutionResult>;

// ── Conditions ──

export type Condition =
  | "with-context"
  | "without-context"
  | "placebo-random"
  | "placebo-minimal"
  | "stale-context"
  | "misleading-context"
  | "with-diff-context"
  | "with-brief-context"
  | "ablation-snapshot"
  | "ablation-conventions"
  | "ablation-test-mapping"
  | "ablation-architecture"
  | "ablation-guidelines"
  | "ablation-key-files"
  | "ablation-dead-files"
  | "ablation-chokepoints"
  | "ablation-tight-coupling"
  | "ablation-cross-cutting"
  | "ablation-instability-feedback"
  | "ablation-hidden-coupling"
  | "ablation-hot-files"
  | "ablation-change-coupling"
  | "ablation-layer-consistency"
  | "ablation-structure"
  | "ablation-low-value-combined"
  | "with-per-file-docs"
  | "mcp-both"
  | "mcp-inspect-only"
  | "mcp-impact-only"
  | "with-hooks"
  | "delivery-scoped"
  | "delivery-hooks"
  | "delivery-skills"
  | "delivery-scoped-hooks"
  | "delivery-hooks-skills"
  | "delivery-scoped-skills"
  | "delivery-all"
  | "delivery-skills-hooks"
  | "delivery-progressive"
  | "delivery-prompt"
  | "delivery-prompt-skills"
  | "delivery-dossier"
  | "delivery-dossier-llm"
  | "delivery-directory"
  | "ablation-keep-core-only"
  | "with-negative-framing"
  | "behavioral-test-stop";

// ── Metrics ──

export interface TurnMetrics {
  turnNumber: number;
  tokens: TokenUsage;
  toolCalls: ToolCallRecord[];
  durationMs: number;
}

export interface SessionMetrics {
  taskId: string;
  repoId: string;
  condition: Condition;
  repetition: number;

  totalTokens: TokenUsage;
  totalCostUsd: number;
  turns: number;
  turnDetails: TurnMetrics[];

  toolCallCount: number;
  toolCallsByType: Record<ToolName, number>;
  explorationCalls: number;
  editingCalls: number;
  executionCalls: number;

  firstEditTurn: number | null;
  firstEditLatencyMs: number | null;
  totalDurationMs: number;
  /** Time spent in setup (npm install, clarte generation) — not agent work */
  setupDurationMs: number;

  /** Number of unique files read during the session */
  uniqueFilesRead: number;
  /** Files read but never written/edited */
  filesReadButNeverEdited: number;
  /** Number of times a file was re-read (same path read more than once) */
  redundantFileReads: number;
  /** Fraction of input tokens served from cache: cacheRead / (cacheRead + input) */
  cacheHitRate: number;

  /** Turns with no edit and no new unique file read */
  wastedTurns: number;
  /** Number of turns after the last edit turn */
  turnsAfterLastEdit: number;
  /** Peak cumulative input tokens seen in a single API call */
  peakInputTokens: number;

  evaluation: EvaluationResult;
  model: string;
}

// ── Evaluation ──

export interface EvaluationCriterion {
  name: string;
  passed: boolean;
  message: string;
}

export interface EvaluationResult {
  passed: boolean;
  score: number;
  criteria: EvaluationCriterion[];
}

export type EvaluatorType =
  | "file-exists"
  | "content-match"
  | "glob-content-match"
  | "test-pass"
  | "test-count"
  | "function-behavior"
  | "typecheck"
  | "coverage-minimum"
  | "diff-check"
  | "hidden-test-pass";

export interface EvaluatorConfig {
  type: EvaluatorType;
  params: Record<string, unknown>;
  description: string;
}

export type Evaluator = (
  workDir: string,
  params: Record<string, unknown>,
) => Promise<EvaluationCriterion>;

// ── Tasks ──

export type TaskCategory =
  | "bug-fix"
  | "add-function"
  | "add-feature"
  | "refactor"
  | "cross-cutting"
  | "test-writing"
  | "code-review";

export type TaskDifficulty = "easy" | "medium" | "hard";

export type PromptStyle = "detailed" | "opaque";

export interface TaskDefinition {
  id: string;
  repoId: string;
  category: TaskCategory;
  prompt: string;
  evaluators: EvaluatorConfig[];
  difficulty: TaskDifficulty;
  promptStyle: PromptStyle;
}

// ── Repos ──

export interface RepoDefinition {
  id: string;
  /** Git URL for cloning (null for local fixtures) */
  gitUrl: string | null;
  /** Commit SHA to pin to */
  pinnedCommit: string | null;
  /** Path to local fixture (relative to benchmark root) */
  fixturePath: string | null;
  language: string;
  /** Command to run after cloning/copying (e.g., "npm install") */
  setupCommand: string | null;
}

// ── Statistics ──

export interface ConfidenceInterval {
  lower: number;
  upper: number;
  level: number;
}

export interface StatisticalTest {
  pValue: number | null;
  testName: string;
  significant: boolean;
  effectSize: number | null;
  effectSizeLabel: string | null;
  adjustedPValue: number | null;
  adjustedSignificant: boolean;
}

// ── Benchmark Config ──

export interface BenchmarkConfig {
  model: string;
  maxTokens: number;
  temperature: number;
  maxTurns: number;
  repetitions: number;
  warmupReps: number;
  seed: number | null;
  pricing: ModelPricing;
  repoFilter: string[];
  taskFilter: string[];
  conditionFilter: Condition[];
  promptStyleFilter: PromptStyle[];
  /** Milliseconds to wait between condition switches for cache cooldown (0 to disable) */
  cacheCooldownMs: number;
  dryRun: boolean;
  verbose: boolean;
  outputDir: string;
  /** Maximum cumulative cost in USD before stopping (e.g., 50.0). No limit if unset. */
  maxCostUsd?: number;
  /** Minimum completed paired comparisons before futility/ceiling checks trigger (default: 4) */
  earlyStopMinPairs: number;
  /** Run conditions in parallel (each condition runs all its sessions sequentially) */
  parallel: boolean;
}

// ── System Metadata ──

export interface SystemMetadata {
  nodeVersion: string;
  platform: string;
  arch: string;
  cpus: number;
  memoryGb: number;
  osVersion: string;
}

// ── Reports ──

export interface AggregatedMetrics {
  sampleSize: number;

  medianInputTokens: number;
  medianOutputTokens: number;
  medianTotalCost: number;
  medianTurns: number;
  medianExplorationCalls: number;
  medianEditingCalls: number;
  medianExecutionCalls: number;
  medianFirstEditTurn: number | null;
  medianDurationMs: number;
  medianUniqueFilesRead: number;
  medianFilesReadButNeverEdited: number;
  medianRedundantFileReads: number;
  medianCacheHitRate: number;
  medianScore: number;
  medianWastedTurns: number;
  medianTurnsAfterLastEdit: number;
  passRate: number;

  /** Interquartile ranges */
  iqrInputTokens: number;
  iqrOutputTokens: number;
  iqrTotalCost: number;
  iqrTurns: number;
  iqrExplorationCalls: number;
  iqrEditingCalls: number;
  iqrDurationMs: number;
  iqrCacheHitRate: number;

  /** 95% bootstrap confidence intervals for key metrics */
  ciCost: ConfidenceInterval | null;
  ciTurns: ConfidenceInterval | null;
  ciDuration: ConfidenceInterval | null;
  ciInputTokens: ConfidenceInterval | null;
}

export interface MetricDeltas {
  inputTokensDelta: number | null;
  outputTokensDelta: number | null;
  costDelta: number | null;
  turnsDelta: number | null;
  explorationCallsDelta: number | null;
  editingCallsDelta: number | null;
  durationDelta: number | null;
  uniqueFilesReadDelta: number | null;
  filesReadButNeverEditedDelta: number | null;
  redundantFileReadsDelta: number | null;
  /** Absolute difference in cache hit rate (percentage points) */
  cacheHitRateDelta: number;
  /** Absolute difference in pass rate (percentage points) */
  passRateDelta: number;
  /** Absolute difference in median score */
  scoreDelta: number;

  /** Per-metric statistical tests */
  tests: Record<string, StatisticalTest>;
}

export interface ComparisonRow {
  taskId: string;
  repoId: string;
  category: TaskCategory;
  difficulty: TaskDifficulty;
  baselineCondition: Condition;
  treatmentCondition: Condition;
  baseline: AggregatedMetrics;
  treatment: AggregatedMetrics;
  deltas: MetricDeltas;
}

export interface StratifiedComparison {
  label: string;
  baselineCondition: Condition;
  treatmentCondition: Condition;
  baseline: AggregatedMetrics;
  treatment: AggregatedMetrics;
  deltas: MetricDeltas;
}

export interface SummaryComparison {
  baselineCondition: Condition;
  treatmentCondition: Condition;
  baseline: AggregatedMetrics;
  treatment: AggregatedMetrics;
  deltas: MetricDeltas;
}

export interface BenchmarkReport {
  timestamp: string;
  /** Clarte version used for context generation */
  clarteVersion: string;
  /** Git SHA of the clarte repo at time of run */
  gitSha: string;
  config: BenchmarkConfig;
  systemMetadata: SystemMetadata;
  /** SHA-256 checksums of fixture source files at run time */
  fixtureChecksums: Record<string, string>;
  sessions: SessionMetrics[];
  skippedSessions: number;
  comparisons: ComparisonRow[];
  /** Stratified by difficulty */
  byDifficulty: StratifiedComparison[];
  /** Stratified by category */
  byCategory: StratifiedComparison[];
  summary: SummaryComparison[];
}

// ── Checkpoint ──

export interface CheckpointData {
  /** Completed sessions so far */
  sessions: SessionMetrics[];
  /** Index of the next task to process */
  nextTaskIndex: number;
  /** Index of the next condition to process within that task */
  nextConditionIndex: number;
  /** Next repetition number (1-based) */
  nextRepetition: number;
  /** Timestamp when checkpoint was saved */
  savedAt: string;
  /** Config hash to verify checkpoint matches current run */
  configHash: string;
}

# clarte-benchmark

> **Keep this file up to date.** When you change the architecture, add a dependency, create a new pattern, or learn a gotcha, update this file in the same step. This is the source of truth for how the project works.
> **This file is your starting point.** Only read additional files when the task requires implementation details not captured here.

## What Is This

Benchmark tailored for the Clarté CLI tool

## Tech Stack

- **Vitest** 3.0.6 (used in 13 files)
- **TypeScript**
- **npm** (package manager)

## Config Constraints

- **Must**: TypeScript strict mode — no implicit any, strict null checks
- **Must**: `noUncheckedIndexedAccess` — index access returns `T | undefined`
- **Target**: TypeScript target `ES2022`

## Working Guidelines

> Analysis-derived guidelines. Follow these when making changes.

- When modifying `src/stats.ts` (Foundation, imported by 2 files), check dependents for breaking changes.
- `fixtures/medium-ts-api/src/client.ts` is a structural chokepoint (separates 6 components). Refactor with extreme care.
- `src/types.ts` is a structural chokepoint (separates 4 components). Refactor with extreme care.
- `fixtures/medium-ts-api/src/utils/validators.ts` is a structural chokepoint (separates 4 components). Refactor with extreme care.
- `src/runner.ts` is a Orchestrator file with high complexity (2 exports, 634 lines). Read thoroughly before modifying; changes are likely to have non-obvious side effects.
- `src/stats.ts` is a Foundation file with high complexity (13 exports, 642 lines). Read thoroughly before modifying; changes are likely to have non-obvious side effects.
- `src/__tests__/stats.test.ts` is a Orchestrator file with medium complexity (0 exports, 519 lines). Read thoroughly before modifying; changes are likely to have non-obvious side effects.
- `src/agent.ts` has multiple risk factors (no tests, tightly coupled). Add tests and Consider extracting an interface.
- `src/reporter.ts` has multiple risk factors (no tests, tightly coupled). Add tests and Consider extracting an interface.
- `src/runner.ts` has multiple risk factors (no tests, tightly coupled). Add tests and Consider extracting an interface.
- When modifying `src/stats.ts`, also check: `src/types.ts`, `src/runner.ts`, `src/cli.ts`, `src/agent.ts`.
- When modifying `src/types.ts`, also check: `src/agent.ts`, `src/cli.ts`, `src/metrics.ts`, `src/cost.ts`.
- When modifying `src/repos/index.ts`, also check: `src/types.ts`, `src/repos/registry.ts`, `src/agent.ts`, `src/runner.ts`.
- When modifying `src/cost.ts`, also check: `src/types.ts`, `src/cli.ts`, `src/metrics.ts`, `src/runner.ts`.
- When modifying `src/tasks/index.ts`, also check: `src/tasks/add-feature.ts`, `src/tasks/add-function.ts`, `src/tasks/bug-fix.ts`, `src/tasks/orientation.ts`.

## Key Files

These are the most interconnected files. Read these first for architectural understanding.

| File | Imported By | Stability |
|------|-------------|-----------|
| `src/runner.ts` (Orchestrator) | 1 file | 90% unstable ⚠️ |
| `src/stats.ts` (Foundation) | 2 files | stable |
| `src/__tests__/stats.test.ts` (Orchestrator) | 0 files | stable |
| `src/types.ts` (Utility) | 39 files | stable |
| `src/repos/index.ts` (Utility) | 1 file | stable |
| `src/cost.ts` (Utility) | 5 files | stable |
| `src/tasks/index.ts` | 2 files | 83% unstable ⚠️ |
| `src/evaluators/index.ts` | 2 files | stable |

## Inferred Conventions

- **Prefer**: camelCase for functions, PascalCase for types, camelCase for constants, camelCase for files
- **Prefer**: Follow the `get` prefix convention for accessor functions (e.g., `getTask`)
- **Prefer**: Named exports (no default exports)
- **Style**: Uses barrel files (1 index re-export files)
- **Style**: Import ordering: external-first, alphabetical within groups

## Code Snapshot

<!-- CODE SNAPSHOT (auto-generated, update when types/stores/services change) -->

### Core Types

```ts
export type PromptStyle = "detailed" | "opaque";  // imported by 39 files

export type TaskDifficulty = "easy" | "medium" | "hard";  // imported by 39 files

export type ToolCategory = "exploration" | "editing" | "execution";  // imported by 39 files

export type ToolName = "read" | "write" | "edit" | "glob" | "grep" | "bash";  // imported by 39 files

export interface ToolExecutionResult {  // imported by 39 files
  output: string;
  record: ToolCallRecord;
}

export interface ConfidenceInterval {  // imported by 39 files
  lower: number;
  upper: number;
  level: number;
}

export interface EvaluationCriterion {  // imported by 39 files
  name: string;
  passed: boolean;
  message: string;
}

export type Condition = "with-context" | "without-context" | "placebo-random" | "placebo-minimal";  // imported by 39 files

export interface EvaluationResult {  // imported by 39 files
  passed: boolean;
  score: number;
  criteria: EvaluationCriterion[];
}

export type Evaluator = (  // imported by 39 files
  workDir: string,
  params: Record<string, unknown>,
) => Promise<EvaluationCriterion>;

export interface EvaluatorConfig {  // imported by 39 files
  type: EvaluatorType;
  params: Record<string, unknown>;
  description: string;
}

export type ToolExecutor = (  // imported by 39 files
  workspaceDir: string,
  input: Record<string, unknown>,
) => Promise<ToolExecutionResult>;

export interface TokenUsage {  // imported by 39 files
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

export interface TurnMetrics {  // imported by 39 files
  turnNumber: number;
  tokens: TokenUsage;
  toolCalls: ToolCallRecord[];
  durationMs: number;
}

export type EvaluatorType =  // imported by 39 files
  | "file-exists"
  | "content-match"
  | "test-pass"
  | "test-count"
  | "function-behavior"
  | "typecheck";

export interface SystemMetadata {  // imported by 39 files
  nodeVersion: string;
  platform: string;
  arch: string;
  cpus: number;
  memoryGb: number;
  osVersion: string;
}

export type TaskCategory =  // imported by 39 files
  | "orientation"
  | "bug-fix"
  | "add-function"
  | "add-feature"
  | "refactor"
  | "cross-cutting"
  | "test-writing"
  | "code-review";

export interface SummaryComparison {  // imported by 39 files
  baselineCondition: Condition;
  treatmentCondition: Condition;
  baseline: AggregatedMetrics;
  treatment: AggregatedMetrics;
  deltas: MetricDeltas;
}

export interface StratifiedComparison {  // imported by 39 files
  label: string;
  baselineCondition: Condition;
  treatmentCondition: Condition;
  baseline: AggregatedMetrics;
  treatment: AggregatedMetrics;
  deltas: MetricDeltas;
}

export interface TaskDefinition {  // imported by 39 files
  id: string;
  repoId: string;
  category: TaskCategory;
  prompt: string;
  evaluators: EvaluatorConfig[];
  difficulty: TaskDifficulty;
  promptStyle: PromptStyle;
}

export interface ToolCallRecord {  // imported by 39 files
  tool: ToolName;
  category: ToolCategory;
  durationMs: number;
  success: boolean;
  timestamp: number;
  /** Target file path for read/write/edit calls */
  targetPath?: string;
}

export interface StatisticalTest {  // imported by 39 files
  pValue: number | null;
  testName: string;
  significant: boolean;
  effectSize: number | null;
  effectSizeLabel: string | null;
  adjustedPValue: number | null;
  adjustedSignificant: boolean;
}

export interface ComparisonRow {  // imported by 39 files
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

export interface ModelPricing {  // imported by 39 files
  /** Cost per million input tokens (USD) */
  inputPerMTok: number;
  /** Cost per million output tokens (USD) */
  outputPerMTok: number;
  /** Cost per million cache-write tokens (USD) */
  cacheWritePerMTok: number;
  /** Cost per million cache-read tokens (USD) */
  cacheReadPerMTok: number;
}

export interface BenchmarkConfig {  // imported by 39 files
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
  dryRun: boolean;
  verbose: boolean;
  outputDir: string;
}

export interface RepoDefinition {  // imported by 39 files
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

export interface CheckpointData {  // imported by 39 files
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

export interface BenchmarkReport {  // imported by 39 files
  timestamp: string;
  /** Clarte version used for context generation */
  clarteVersion: string;
  /** Git SHA of the clarte repo at time of run */
  gitSha: string;
  config: BenchmarkConfig;
  systemMetadata: SystemMetadata;
  sessions: SessionMetrics[];
  skippedSessions: number;
  comparisons: ComparisonRow[];
  /** Stratified by difficulty */
  byDifficulty: StratifiedComparison[];
  /** Stratified by category */
  byCategory: StratifiedComparison[];
  summary: SummaryComparison[];
}

export interface MetricDeltas {  // imported by 39 files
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

export interface AggregatedMetrics {  // imported by 39 files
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

export interface SessionMetrics {  // imported by 39 files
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
```

### Key Functions

```ts
export function emptyDeltas(): MetricDeltas

export function generatePlaceboRandom(): string

export function iqrOf(arr: number[]): number

export function medianOf(arr: number[]): number

export function emptyAggregatedMetrics(): AggregatedMetrics

export function cliffsDelta( a: number[], b: number[], ):

export function mannWhitneyU( a: number[], b: number[], ):

export function wilcoxonSignedRank( a: number[], b: number[], ):

export function aggregateMetrics(sessions: SessionMetrics[]): AggregatedMetrics

export function benjaminiHochberg(allTests: StatisticalTest[], alpha = 0.05): void

export function fisherExact( passA: number, totalA: number, passB: number, totalB: number,

export function computeDeltas( baseline: AggregatedMetrics, treatment: AggregatedMetrics, ): MetricDeltas

export function estimateCost(tokens: TokenUsage, pricing: ModelPricing): number  // imported by 5 files

export function bootstrapCI( arr: number[], level = 0.95, nResamples = 10_000, ): ConfidenceInterval | null

export function getTask(id: string): TaskDefinition | undefined

export async function prepareWorkspace(repo: RepoDefinition): Promise<string>

export async function generateClarteContext(workDir: string): Promise<string>

export async function cleanupWorkspace(workDir: string): Promise<void>

export function generatePlaceboMinimal(language: string, testFramework: string): string

export function computeStatisticalTests( baselineSessions: SessionMetrics[], treatmentSessions: SessionMetrics[], ): Record<string, StatisticalTest>

export async function runSetupCommand( workDir: string, command: string, ): Promise<void>

export async function runAgent(options: AgentOptions): Promise<SessionMetrics>

export function estimateDryRunCost( taskCount: number, config: BenchmarkConfig, ): DryRunEstimate  // imported by 5 files

export async function runEvaluators( workDir: string, configs: EvaluatorConfig[], ): Promise<EvaluationResult>

export function getTasksForRepo(repoId: string): TaskDefinition[]

export function createMetricsCollector(): MetricsCollector

export function parseTestCount(output: string): number

export async function writeJsonReport( report: BenchmarkReport, outputDir: string, ): Promise<string>

export async function runBenchmark( config: BenchmarkConfig, options: RunOptions =

export function validateCommand(command: string): string | null

export async function writeMarkdownReport( report: BenchmarkReport, outputDir: string, ): Promise<string>

export async function evaluate( workDir: string, params: Record<string, unknown>, ): Promise<EvaluationCriterion>

export async function evaluate( workDir: string, params: Record<string, unknown>, ): Promise<EvaluationCriterion>

export async function evaluate( workDir: string, params: Record<string, unknown>, ): Promise<EvaluationCriterion>

export async function evaluate( workDir: string, params: Record<string, unknown>, ): Promise<EvaluationCriterion>

export async function evaluate( workDir: string, params: Record<string, unknown>, ): Promise<EvaluationCriterion>

export async function executeTool( workspaceDir: string, input: Record<string, unknown>, ): Promise<ToolExecutionResult>

export async function executeTool( workspaceDir: string, input: Record<string, unknown>, ): Promise<ToolExecutionResult>

export async function executeTool( workspaceDir: string, input: Record<string, unknown>, ): Promise<ToolExecutionResult>

export async function executeTool( workspaceDir: string, input: Record<string, unknown>, ): Promise<ToolExecutionResult>

export async function executeTool( workspaceDir: string, input: Record<string, unknown>, ): Promise<ToolExecutionResult>

export async function evaluate( workDir: string, params: Record<string, unknown>, ): Promise<EvaluationCriterion>

export async function executeTool( workspaceDir: string, input: Record<string, unknown>, ): Promise<ToolExecutionResult>
```

<!-- /CODE SNAPSHOT -->

## Test Coverage Map

- **Must**: When modifying `src/stats.ts`, run its tests: `src/__tests__/stats.test.ts` (unit)
- **Must**: When modifying `src/types.ts`, run its tests: `src/__tests__/cost.test.ts` (unit), `src/__tests__/metrics.test.ts` (integration), `src/__tests__/stats.test.ts` (unit)
- **Must**: When modifying `src/cost.ts`, run its tests: `src/__tests__/cost.test.ts` (unit), `src/__tests__/metrics.test.ts` (integration)
- **Must**: When modifying `src/evaluators/index.ts`, run its tests: `src/__tests__/evaluators.test.ts` (integration)
- **Prefer**: Add tests for uncovered files: `fixtures/medium-ts-api/src/config.ts`, `fixtures/medium-ts-api/src/middleware/auth.ts`, `fixtures/medium-ts-api/src/middleware/logging.ts`, `fixtures/medium-ts-api/src/utils/url.ts`, `src/agent.ts`, `src/evaluators/function-behavior.ts`, `src/evaluators/test-pass.ts`, `src/evaluators/typecheck.ts`, `src/reporter.ts`, `src/repos/registry.ts`
  (10 more untested files)
- **Style**: Test convention: co-located .test files (`*.test.{ts,tsx,js,jsx}`)

## Project Structure

```
src/
  __tests__/
```

## Dead Files

Files not imported by any other source file. Candidates for removal or missing entry points.

- `fixtures/medium-ts-api/src/resources/comments.ts`
- `fixtures/medium-ts-api/src/resources/posts.ts`
- `src/compare.ts`

## Architectural Chokepoints

Files whose removal would disconnect parts of the codebase. Refactor with extreme care.

| File | Separates | Imported By |
|------|-----------|-------------|
| `fixtures/medium-ts-api/src/client.ts` | 6 components | 5 files |
| `src/types.ts` | 4 components | 39 files |
| `fixtures/medium-ts-api/src/utils/validators.ts` | 4 components | 4 files |
| `fixtures/medium-ts-api/src/utils/rate-limiter.ts` | 4 components | 2 files |
| `fixtures/tiny-ts-app/src/utils.ts` | 4 components | 1 file |

## Tight Coupling

File pairs where one file imports many named exports from another, indicating strong coupling. Consider an intermediate interface if refactoring.

- `src/runner.ts` imports 12 names from `src/types.ts`
- `src/__tests__/stats.test.ts` imports 11 names from `src/stats.ts`
- `src/agent.ts` imports 8 names from `src/types.ts`
- `src/metrics.ts` imports 8 names from `src/types.ts`
- `src/reporter.ts` imports 8 names from `src/types.ts`
- `fixtures/medium-ts-api/src/__tests__/validators.test.ts` imports 7 names from `fixtures/medium-ts-api/src/utils/validators.ts`
- `src/runner.ts` imports 6 names from `src/repos/index.ts`
- `src/runner.ts` imports 6 names from `src/stats.ts`
- `src/stats.ts` imports 5 names from `src/types.ts`
- `src/__tests__/stats.test.ts` imports 5 names from `src/types.ts`

## Key Patterns

- angular commit style

## Model Pricing (USD per million tokens)

| Model | API ID | Input | Output | Cache Write | Cache Read |
|-------|--------|-------|--------|-------------|------------|
| Opus 4.6 | `claude-opus-4-6` | $5 | $25 | $6.25 | $0.50 |
| Sonnet 4.6 | `claude-sonnet-4-6` | $3 | $15 | $3.75 | $0.30 |
| Sonnet 4.5 | `claude-sonnet-4-5-20250929` | $3 | $15 | $3.75 | $0.30 |
| Haiku 4.5 | `claude-haiku-4-5-20251001` | $1 | $5 | $1.25 | $0.10 |

Pricing definitions: `src/cost.ts`. Use version-pinned model IDs to avoid silent pricing changes.

## CLI Defaults

- **Model**: `claude-sonnet-4-6`
- **Tasks**: 12 core tasks (`CORE_TASKS` in `src/tasks/index.ts`), all local fixtures (2 repos). Use `--all-tasks` for the full set.
- **Conditions**: `with-context`, `without-context`, `placebo-minimal`, `with-brief-context`. Use `--all-conditions` for all 8.
- **Repetitions**: 7
- **Max turns**: 25, **Max tokens**: 8192, **Temperature**: 0

Default run: 12 tasks × 4 conditions × 7 reps = **336 sessions** (~$197 Sonnet, ~$66 Haiku).

## Development

```bash
npm install
```

```bash
npm run test
```

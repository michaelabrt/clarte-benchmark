import { readFile, writeFile, rm, rename } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import os from "node:os";
import { execSync } from "node:child_process";
import pc from "picocolors";
import type {
  BenchmarkConfig,
  BenchmarkReport,
  SessionMetrics,
  ComparisonRow,
  CheckpointData,
  SystemMetadata,
  StratifiedComparison,
  SummaryComparison,
  TaskCategory,
  TaskDifficulty,
  Condition,
} from "./types.js";
import { ALL_TASKS } from "./tasks/index.js";
import { REPOS } from "./repos/registry.js";
import {
  prepareWorkspace,
  runSetupCommand,
  generateClarteContext,
  generateClarteContextWithGraph,
  generatePlaceboRandom,
  generatePlaceboMinimal,
  generateStaleContext,
  generateMisleadingContext,
  generateClarteDiffContext,
  generateClarteBriefContext,
  generateClarteAblationContext,
  generateClarteDirectiveAblation,
  cleanupWorkspace,
  removeClarteArtifacts,
} from "./repos/index.js";
import { runAgent } from "./agent.js";
import { MCP_TOOL_DEFINITIONS, MCP_TOOL_EXECUTORS } from "./tools/index.js";
import { runEvaluators } from "./evaluators/index.js";
import { estimateDryRunCost } from "./cost.js";
import {
  aggregateMetrics,
  computeDeltas,
  computeStatisticalTests,
  emptyAggregatedMetrics,
  emptyDeltas,
  benjaminiHochberg,
} from "./stats.js";
import { computeFixtureChecksum } from "./checksum.js";
import type { StatisticalTest } from "./types.js";

// ── Directive-level ablation (post-process: strip specific lines from full context) ──

const DIRECTIVE_ABLATION_MAP: Partial<Record<Condition, RegExp>> = {
  "ablation-instability-feedback": /^- `[^`]+` has high dependency instability \(.*\n/gm,
};

// ── Ablation section mapping (exclude-based: remove one section to test its value) ──

const ABLATION_MAP: Partial<Record<Condition, string>> = {
  "ablation-snapshot": "code-snapshot",
  "ablation-conventions": "conventions",
  "ablation-test-mapping": "test-mapping",
  "ablation-architecture": "architecture",
  "ablation-guidelines": "working-guidelines",
  "ablation-key-files": "key-files",
  "ablation-dead-files": "dead-files",
  "ablation-chokepoints": "chokepoints",
  "ablation-tight-coupling": "tight-coupling",
  "ablation-cross-cutting": "cross-cutting",
  "ablation-hidden-coupling": "hidden-coupling",
  "ablation-hot-files": "hot-files",
  "ablation-change-coupling": "change-coupling",
  "ablation-layer-consistency": "layer-consistency",
  "ablation-structure": "structure",
  "ablation-low-value-combined": "dead-files,chokepoints,tight-coupling,hidden-coupling,layer-consistency",
};

// ── Retry ──

const RETRY_DELAYS = [2_000, 4_000, 8_000];
const RETRYABLE_STATUS = new Set([429, 500, 529]);

async function withRetry<T>(
  fn: () => Promise<T>,
  label: string,
  verbose: boolean,
): Promise<T> {
  for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const status = (err as { status?: number }).status;
      const isRetryable = status !== undefined && RETRYABLE_STATUS.has(status);
      const hasMoreAttempts = attempt < RETRY_DELAYS.length;

      if (!isRetryable || !hasMoreAttempts) throw err;

      const delay = RETRY_DELAYS[attempt]!;
      if (verbose) {
        console.log(pc.yellow(`  Retry ${attempt + 1}/${RETRY_DELAYS.length} for ${label} (${status}) — waiting ${delay}ms`));
      }
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw new Error("withRetry exhausted");
}

// ── Checkpointing ──

/** @internal Exported for testing */
export function configHash(config: BenchmarkConfig): string {
  const key = JSON.stringify({
    model: config.model,
    maxTurns: config.maxTurns,
    repetitions: config.repetitions,
    warmupReps: config.warmupReps,
    repoFilter: config.repoFilter,
    taskFilter: config.taskFilter,
    conditionFilter: config.conditionFilter,
    promptStyleFilter: config.promptStyleFilter,
  });
  return createHash("sha256").update(key).digest("hex").slice(0, 16);
}

function checkpointPath(outputDir: string): string {
  return join(outputDir, "checkpoint.json");
}

async function saveCheckpoint(
  outputDir: string,
  data: CheckpointData,
): Promise<void> {
  const tmpPath = checkpointPath(outputDir) + ".tmp";
  await writeFile(tmpPath, JSON.stringify(data, null, 2), "utf-8");
  await rename(tmpPath, checkpointPath(outputDir));
}

async function loadCheckpoint(
  outputDir: string,
  config: BenchmarkConfig,
): Promise<CheckpointData | null> {
  try {
    const raw = await readFile(checkpointPath(outputDir), "utf-8");
    const data = JSON.parse(raw) as CheckpointData;
    if (data.configHash !== configHash(config)) {
      console.log(pc.yellow("  Checkpoint config mismatch — starting fresh"));
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

async function deleteCheckpoint(outputDir: string): Promise<void> {
  try {
    await rm(checkpointPath(outputDir));
  } catch {
    // file may not exist
  }
}

// ── System Metadata ──

function collectSystemMetadata(): SystemMetadata {
  let osVersion = `${os.type()} ${os.release()}`;
  try {
    osVersion = execSync("uname -a", { encoding: "utf-8", timeout: 5_000 }).trim();
  } catch { /* fallback to os module */ }

  return {
    nodeVersion: process.version,
    platform: os.platform(),
    arch: os.arch(),
    cpus: os.cpus().length,
    memoryGb: Math.round(os.totalmem() / (1024 * 1024 * 1024) * 10) / 10,
    osVersion,
  };
}

// ── Randomization ──

function shuffleArray<T>(arr: T[], seed: number | null): T[] {
  const shuffled = [...arr];
  let s = seed ?? Date.now();
  const rand = () => {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    return s / 0x7fffffff;
  };

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled;
}

// ── Early Stopping ──

interface EarlyStopResult {
  stop: boolean;
  reason: string;
}

/**
 * Check early stopping rules after each session.
 * All 4 rules are hard stops during calibration.
 * TODO: Convert turn saturation (#2) and ceiling (#4) to warnings once benchmark is stable.
 */
function checkEarlyStop(
  sessions: SessionMetrics[],
  config: BenchmarkConfig,
): EarlyStopResult | null {
  // Rule 3 - Cost guard (checked every session, no minimum)
  if (config.maxCostUsd !== undefined) {
    const totalCost = sessions.reduce((sum, s) => sum + s.totalCostUsd, 0);
    if (totalCost >= config.maxCostUsd) {
      return {
        stop: true,
        reason: `Cost guard: cumulative cost ($${totalCost.toFixed(2)}) reached --max-cost limit ($${config.maxCostUsd.toFixed(2)}).`,
      };
    }
  }

  // Rule 2 - Turn saturation (need at least 4 sessions)
  // TODO: Convert to warning once benchmark is stable
  if (sessions.length >= 4) {
    const allMaxTurns = sessions.every((s) => s.turns >= config.maxTurns);
    if (allMaxTurns) {
      return {
        stop: true,
        reason: `Turn saturation: all ${sessions.length} sessions exhausted max turns (${config.maxTurns}). Results reflect turn limits, not context impact. Consider increasing --max-turns.`,
      };
    }
  }

  // Rules 1 & 4 require completed pairs
  const minPairs = config.earlyStopMinPairs;
  const pairMap = new Map<string, { with?: SessionMetrics; without?: SessionMetrics }>();
  for (const s of sessions) {
    const key = `${s.taskId}::${s.repetition}`;
    if (!pairMap.has(key)) pairMap.set(key, {});
    const pair = pairMap.get(key)!;
    if (s.condition === "with-context") pair.with = s;
    else if (s.condition === "without-context") pair.without = s;
  }

  const completePairs: Array<{ with: SessionMetrics; without: SessionMetrics }> = [];
  for (const pair of pairMap.values()) {
    if (pair.with && pair.without) {
      completePairs.push({ with: pair.with, without: pair.without });
    }
  }

  if (completePairs.length < minPairs) return null;

  const withPassRate = completePairs.filter((p) => p.with.evaluation.passed).length / completePairs.length;
  const withoutPassRate = completePairs.filter((p) => p.without.evaluation.passed).length / completePairs.length;

  // Rule 1 - Futility (0% pass both conditions)
  if (withPassRate === 0 && withoutPassRate === 0) {
    return {
      stop: true,
      reason: `Futility: 0% pass rate across both conditions after ${completePairs.length} pairs. Task is too hard or evaluators misconfigured.`,
    };
  }

  // Rule 4 - Ceiling (both 100%, <5% cost delta)
  // TODO: Convert to warning once benchmark is stable
  if (withPassRate === 1 && withoutPassRate === 1) {
    const avgWithCost = completePairs.reduce((sum, p) => sum + p.with.totalCostUsd, 0) / completePairs.length;
    const avgWithoutCost = completePairs.reduce((sum, p) => sum + p.without.totalCostUsd, 0) / completePairs.length;
    const costDelta = avgWithoutCost > 0 ? Math.abs(avgWithCost - avgWithoutCost) / avgWithoutCost : 0;
    if (costDelta < 0.05) {
      return {
        stop: true,
        reason: `Ceiling: both conditions at 100% pass with ${(costDelta * 100).toFixed(1)}% cost difference after ${completePairs.length} pairs. Task may not differentiate. Consider a harder task.`,
      };
    }
  }

  return null;
}

// ── Signal Handling ──

let currentWorkDir: string | null = null;
let signalHandlersRegistered = false;

function registerSignalHandlers(
  config: BenchmarkConfig,
  getSessions: () => SessionMetrics[],
): void {
  if (signalHandlersRegistered) return;
  signalHandlersRegistered = true;

  const handler = async (signal: string) => {
    console.log(pc.yellow(`\n  Received ${signal} — saving checkpoint and cleaning up...`));
    try {
      const sessions = getSessions();
      if (sessions.length > 0) {
        await saveCheckpoint(config.outputDir, {
          sessions,
          nextTaskIndex: 0,
          nextConditionIndex: 0,
          nextRepetition: 1,
          savedAt: new Date().toISOString(),
          configHash: configHash(config),
        });
        console.log(pc.green(`  Checkpoint saved (${sessions.length} sessions).`));
      }
    } catch {
      // Best-effort save
    }
    try {
      if (currentWorkDir) {
        await cleanupWorkspace(currentWorkDir);
      }
    } catch {
      // Best-effort cleanup
    }
    process.exit(1);
  };

  process.on("SIGINT", () => void handler("SIGINT"));
  process.on("SIGTERM", () => void handler("SIGTERM"));
}

// ── Benchmark Runner ──

export interface RunOptions {
  resume?: boolean;
  clarteVersion?: string;
  gitSha?: string;
}

export async function runBenchmark(
  config: BenchmarkConfig,
  options: RunOptions = {},
): Promise<BenchmarkReport> {
  const { resume = false, clarteVersion = "unknown", gitSha = "unknown" } = options;

  const systemMetadata = collectSystemMetadata();

  // Filter tasks and repos
  const tasks = ALL_TASKS.filter((t) => {
    if (config.taskFilter.length > 0 && !config.taskFilter.includes(t.id))
      return false;
    if (config.repoFilter.length > 0 && !config.repoFilter.includes(t.repoId))
      return false;
    if (config.promptStyleFilter.length > 0 && !config.promptStyleFilter.includes(t.promptStyle))
      return false;
    return true;
  });

  const conditions: Condition[] = config.conditionFilter.length > 0
    ? config.conditionFilter
    : ["without-context", "with-context"];

  // Power analysis warning
  if (!config.dryRun && config.repetitions < 15) {
    console.log(pc.yellow(`  Warning: ${config.repetitions} repetitions provides low statistical power.`));
    console.log(pc.yellow(`  Recommend 15+ reps for meaningful results, 20+ for publishable results.`));
    console.log();
  }

  // Dry run
  if (config.dryRun) {
    const estimate = estimateDryRunCost(tasks.length, {
      ...config,
      conditionFilter: [...conditions],
    });
    console.log(pc.bold("\nDry Run Cost Estimate"));
    console.log(pc.dim("─".repeat(40)));
    console.log(`  Tasks:        ${estimate.breakdown.taskCount}`);
    console.log(`  Conditions:   ${estimate.breakdown.conditionCount}`);
    console.log(`  Repetitions:  ${estimate.breakdown.repetitions}`);
    console.log(`  Warmup reps:  ${config.warmupReps}`);
    console.log(`  Total runs:   ${estimate.breakdown.totalSessions}`);
    console.log(pc.dim("─".repeat(40)));
    console.log(`  Est. per task: $${estimate.perTaskUsd.toFixed(4)}`);
    console.log(pc.bold(`  Est. total:    $${estimate.totalUsd.toFixed(2)}`));
    console.log();

    return {
      timestamp: new Date().toISOString(),
      clarteVersion,
      gitSha,
      config,
      systemMetadata,
      fixtureChecksums: {},
      sessions: [],
      skippedSessions: 0,
      comparisons: [],
      byDifficulty: [],
      byCategory: [],
      summary: emptySummary(),
    };
  }

  // Compute fixture checksums for reproducibility
  const fixtureChecksums: Record<string, string> = {};
  const fixtureRepos = REPOS.filter((r) => r.fixturePath !== null);
  for (const repo of fixtureRepos) {
    try {
      fixtureChecksums[repo.id] = await computeFixtureChecksum(repo.fixturePath!);
    } catch {
      fixtureChecksums[repo.id] = "error";
    }
  }

  const totalReps = config.warmupReps + config.repetitions;

  // Register signal handlers for graceful shutdown
  registerSignalHandlers(config, () => sessions);

  console.log(pc.bold(`\nBenchmark: ${tasks.length} tasks × ${conditions.length} conditions × ${config.repetitions} reps`));
  if (config.warmupReps > 0) {
    console.log(pc.dim(`  (${config.warmupReps} warmup rep(s) will be discarded)`));
  }
  console.log();

  // Load checkpoint if resuming
  let sessions: SessionMetrics[] = [];
  let skippedSessions = 0;
  let startTaskIdx = 0;
  let startCondIdx = 0;
  let startRep = 1;

  if (resume) {
    const checkpoint = await loadCheckpoint(config.outputDir, config);
    if (checkpoint) {
      sessions = checkpoint.sessions;
      startTaskIdx = checkpoint.nextTaskIndex;
      startCondIdx = checkpoint.nextConditionIndex;
      startRep = checkpoint.nextRepetition;
      console.log(pc.green(`  Resumed from checkpoint: ${sessions.length} sessions completed`));
    }
  }

  // Build run schedule: interleave conditions per task for fairness
  interface RunUnit {
    taskIdx: number;
    condIdx: number;
    rep: number;
    isWarmup: boolean;
  }

  const schedule: RunUnit[] = [];
  for (let ti = 0; ti < tasks.length; ti++) {
    for (let rep = 1; rep <= totalReps; rep++) {
      const isWarmup = rep <= config.warmupReps;
      // Interleave conditions within each rep
      const condOrder = shuffleArray(
        conditions.map((_, ci) => ci),
        config.seed !== null ? config.seed + ti * 1000 + rep : null,
      );
      for (const ci of condOrder) {
        schedule.push({ taskIdx: ti, condIdx: ci, rep, isWarmup });
      }
    }
  }

  // Skip already-completed runs if resuming
  let scheduleStart = 0;
  if (resume && sessions.length > 0) {
    // Simple: skip the number of completed non-warmup sessions
    // plus warmup sessions that were run
    scheduleStart = 0;
    for (let i = 0; i < schedule.length && scheduleStart < schedule.length; i++) {
      const unit = schedule[i]!;
      if (unit.isWarmup) {
        scheduleStart++;
        continue;
      }
      const task = tasks[unit.taskIdx]!;
      const condition = conditions[unit.condIdx]!;
      const found = sessions.some(
        (s) =>
          s.taskId === task.id &&
          s.condition === condition &&
          s.repetition === unit.rep - config.warmupReps,
      );
      if (found) scheduleStart++;
      else break;
    }
  }

  const totalScheduled = schedule.length - scheduleStart;
  let completed = 0;
  let earlyStopTriggered = false;
  const sessionDurations: number[] = [];

  for (let si = scheduleStart; si < schedule.length; si++) {
    const unit = schedule[si]!;
    const task = tasks[unit.taskIdx]!;
    const condition = conditions[unit.condIdx]!;
    const repo = REPOS.find((r) => r.id === task.repoId);

    if (!repo) {
      console.log(pc.red(`  Repo not found: ${task.repoId}, skipping ${task.id}`));
      continue;
    }

    const repLabel = unit.isWarmup ? `warmup ${unit.rep}` : `rep ${unit.rep - config.warmupReps}/${config.repetitions}`;
    const label = `${task.id} [${condition}] ${repLabel}`;
    completed++;
    const progress = `[${completed}/${totalScheduled}]`;

    // ETA calculation
    let etaStr = "";
    if (sessionDurations.length > 0) {
      const avgMs = sessionDurations.reduce((a, b) => a + b, 0) / sessionDurations.length;
      const remaining = totalScheduled - completed;
      const etaMs = avgMs * remaining;
      const etaMins = Math.ceil(etaMs / 60_000);
      etaStr = etaMins > 0 ? ` ETA: ~${etaMins}m` : "";
    }

    if (unit.isWarmup) {
      console.log(pc.dim(`${progress} ▸ ${label} (discarded)${etaStr}`));
    } else {
      console.log(pc.cyan(`${progress} ▸ ${label}${etaStr}`));
    }

    let workDir: string | null = null;
    const runStart = performance.now();
    try {
      const setupStart = performance.now();

      // Prepare fresh workspace
      workDir = await prepareWorkspace(repo);
      currentWorkDir = workDir;

      // Run setup command if specified
      if (repo.setupCommand) {
        if (config.verbose) {
          console.log(pc.dim(`  Setup: ${repo.setupCommand}`));
        }
        await runSetupCommand(workDir, repo.setupCommand);
      }

      // Generate context based on condition
      let contextContent: string | null = null;
      let keepGraphJson = false;
      if (condition === "with-context-mcp") {
        if (config.verbose) {
          console.log(pc.dim("  Generating clarte context (MCP: keeping graph.json)..."));
        }
        try {
          contextContent = await generateClarteContextWithGraph(workDir);
          keepGraphJson = true;
        } catch (err) {
          console.log(pc.red(`  SKIP: clarte generation failed: ${(err as Error).message}`));
          if (!unit.isWarmup) skippedSessions++;
          console.log();
          continue;
        }
      } else if (condition === "with-context") {
        if (config.verbose) {
          console.log(pc.dim("  Generating clarte context..."));
        }
        try {
          contextContent = await generateClarteContext(workDir);
        } catch (err) {
          console.log(pc.red(`  SKIP: clarte generation failed: ${(err as Error).message}`));
          if (!unit.isWarmup) skippedSessions++;
          console.log();
          continue;
        }
      } else if (condition === "placebo-random") {
        contextContent = generatePlaceboRandom();
      } else if (condition === "placebo-minimal") {
        contextContent = generatePlaceboMinimal(repo.language, "vitest");
      } else if (condition === "stale-context") {
        contextContent = generateStaleContext(repo.language);
      } else if (condition === "misleading-context") {
        contextContent = generateMisleadingContext(repo.language);
      } else if (condition === "with-diff-context") {
        if (config.verbose) {
          console.log(pc.dim("  Generating clarte diff context..."));
        }
        try {
          contextContent = await generateClarteDiffContext(workDir);
        } catch (err) {
          console.log(pc.red(`  SKIP: clarte --diff failed: ${(err as Error).message}`));
          if (!unit.isWarmup) skippedSessions++;
          console.log();
          continue;
        }
      } else if (condition === "with-brief-context") {
        if (config.verbose) {
          console.log(pc.dim("  Generating clarte brief context..."));
        }
        try {
          contextContent = await generateClarteBriefContext(workDir);
        } catch (err) {
          console.log(pc.red(`  SKIP: clarte brief failed: ${(err as Error).message}`));
          if (!unit.isWarmup) skippedSessions++;
          console.log();
          continue;
        }
      } else if (DIRECTIVE_ABLATION_MAP[condition]) {
        const pattern = DIRECTIVE_ABLATION_MAP[condition]!;
        if (config.verbose) {
          console.log(pc.dim(`  Generating clarte directive ablation context...`));
        }
        try {
          contextContent = await generateClarteDirectiveAblation(workDir, pattern);
        } catch (err) {
          console.log(pc.red(`  SKIP: clarte directive ablation failed: ${(err as Error).message}`));
          if (!unit.isWarmup) skippedSessions++;
          console.log();
          continue;
        }
      } else {
        const ablationSection = ABLATION_MAP[condition];
        if (ablationSection) {
          if (config.verbose) {
            console.log(pc.dim(`  Generating clarte ablation context (-${ablationSection})...`));
          }
          try {
            contextContent = await generateClarteAblationContext(workDir, ablationSection);
          } catch (err) {
            console.log(pc.red(`  SKIP: clarte ablation failed: ${(err as Error).message}`));
            if (!unit.isWarmup) skippedSessions++;
            console.log();
            continue;
          }
        }
      }

      // Remove any Clarté artifacts so the agent cannot read them directly
      // (context is injected via system prompt, not filesystem)
      // For MCP condition, graph.json was already preserved by generateClarteContextWithGraph
      if (!keepGraphJson) {
        await removeClarteArtifacts(workDir);
      }

      const setupDurationMs = performance.now() - setupStart;

      // Run agent
      const placeholderEval = { passed: false, score: 0, criteria: [] };

      if (config.verbose) {
        console.log(pc.dim("  Running agent..."));
      }

      const agentWorkDir = workDir;
      const isMcpCondition = condition === "with-context-mcp";
      const session = await withRetry(
        () => runAgent({
          workspaceDir: agentWorkDir,
          taskPrompt: task.prompt,
          contextContent,
          config,
          taskId: task.id,
          repoId: task.repoId,
          condition,
          repetition: unit.isWarmup ? 0 : unit.rep - config.warmupReps,
          evaluation: placeholderEval,
          pricing: config.pricing,
          setupDurationMs,
          extraToolDefinitions: isMcpCondition ? MCP_TOOL_DEFINITIONS : undefined,
          extraToolExecutors: isMcpCondition ? MCP_TOOL_EXECUTORS : undefined,
        }),
        label,
        config.verbose,
      );

      // Evaluate results
      if (config.verbose) {
        console.log(pc.dim("  Evaluating..."));
      }
      const evaluation = await runEvaluators(workDir, task.evaluators);
      session.evaluation = evaluation;

      const status = evaluation.passed ? pc.green("PASS") : pc.red("FAIL");
      console.log(
        `  ${status} | ${session.turns} turns | ${session.totalTokens.inputTokens + session.totalTokens.outputTokens} tokens | $${session.totalCostUsd.toFixed(4)}`,
      );

      if (config.verbose) {
        for (const c of evaluation.criteria) {
          const icon = c.passed ? pc.green("✓") : pc.red("✗");
          console.log(`    ${icon} ${c.name}`);
        }
      }
      console.log();

      // Only record non-warmup sessions
      if (!unit.isWarmup) {
        sessions.push(session);

        // Early stopping check
        const stopResult = checkEarlyStop(sessions, config);
        if (stopResult?.stop) {
          console.log(pc.red(`\n  EARLY STOP: ${stopResult.reason}\n`));
          await saveCheckpoint(config.outputDir, {
            sessions,
            nextTaskIndex: unit.taskIdx,
            nextConditionIndex: unit.condIdx,
            nextRepetition: unit.rep,
            savedAt: new Date().toISOString(),
            configHash: configHash(config),
          });
          // Break out of the main loop; report generation still runs below
          earlyStopTriggered = true;
          break;
        }

        // Save checkpoint
        await saveCheckpoint(config.outputDir, {
          sessions,
          nextTaskIndex: unit.taskIdx,
          nextConditionIndex: unit.condIdx,
          nextRepetition: unit.rep,
          savedAt: new Date().toISOString(),
          configHash: configHash(config),
        });
      }
    } catch (err) {
      console.log(pc.red(`  Error: ${(err as Error).message}`));
      if (!unit.isWarmup) skippedSessions++;
      console.log();
    } finally {
      sessionDurations.push(performance.now() - runStart);
      if (workDir) {
        await cleanupWorkspace(workDir);
        currentWorkDir = null;
      }
    }

    // Cache cooldown: sleep between runs to let API-side caches expire
    if (config.cacheCooldownMs > 0 && si < schedule.length - 1) {
      const next = schedule[si + 1];
      // Only sleep when switching conditions for the same task
      if (next && next.taskIdx === unit.taskIdx && next.condIdx !== unit.condIdx) {
        if (config.verbose) {
          console.log(pc.dim(`  Cache cooldown: ${config.cacheCooldownMs}ms`));
        }
        await new Promise((r) => setTimeout(r, config.cacheCooldownMs));
      }
    }
  }

  // Clean up checkpoint on successful completion (keep on early stop for resume)
  if (!earlyStopTriggered) {
    await deleteCheckpoint(config.outputDir);
  }

  // Determine treatment conditions (everything except baseline)
  const baselineCondition: Condition = "without-context";
  const treatmentConditions = conditions.filter((c) => c !== baselineCondition);

  // Build comparisons
  const comparisons = buildComparisons(sessions, tasks, baselineCondition, treatmentConditions);

  // Build stratified comparisons
  const byDifficulty = buildStratifiedByDifficulty(sessions, tasks, baselineCondition, treatmentConditions);
  const byCategory = buildStratifiedByCategory(sessions, tasks, baselineCondition, treatmentConditions);

  // Build summary
  const summary = buildSummary(sessions, baselineCondition, treatmentConditions);

  // Apply Benjamini-Hochberg correction across all tests
  const allTests: StatisticalTest[] = [];
  for (const row of comparisons) {
    allTests.push(...Object.values(row.deltas.tests));
  }
  for (const row of byDifficulty) {
    allTests.push(...Object.values(row.deltas.tests));
  }
  for (const row of byCategory) {
    allTests.push(...Object.values(row.deltas.tests));
  }
  for (const sc of summary) {
    allTests.push(...Object.values(sc.deltas.tests));
  }
  benjaminiHochberg(allTests);

  return {
    timestamp: new Date().toISOString(),
    clarteVersion,
    gitSha,
    config,
    systemMetadata,
    fixtureChecksums,
    sessions,
    skippedSessions,
    comparisons,
    byDifficulty,
    byCategory,
    summary,
  };
}

/** @internal Exported for testing */
export function buildComparisons(
  sessions: SessionMetrics[],
  tasks: typeof ALL_TASKS,
  baselineCondition: Condition,
  treatmentConditions: Condition[],
): ComparisonRow[] {
  const rows: ComparisonRow[] = [];

  for (const task of tasks) {
    const baselineSessions = sessions.filter(
      (s) => s.taskId === task.id && s.condition === baselineCondition,
    );
    if (baselineSessions.length === 0) continue;

    for (const treatCond of treatmentConditions) {
      const treatSessions = sessions.filter(
        (s) => s.taskId === task.id && s.condition === treatCond,
      );
      if (treatSessions.length === 0) continue;

      const baseMetrics = aggregateMetrics(baselineSessions);
      const treatMetrics = aggregateMetrics(treatSessions);
      const deltas = computeDeltas(baseMetrics, treatMetrics);
      deltas.tests = computeStatisticalTests(baselineSessions, treatSessions);

      rows.push({
        taskId: task.id,
        repoId: task.repoId,
        category: task.category,
        difficulty: task.difficulty,
        baselineCondition,
        treatmentCondition: treatCond,
        baseline: baseMetrics,
        treatment: treatMetrics,
        deltas,
      });
    }
  }

  return rows;
}

/** @internal Exported for testing */
export function buildStratifiedByDifficulty(
  sessions: SessionMetrics[],
  tasks: typeof ALL_TASKS,
  baselineCondition: Condition,
  treatmentConditions: Condition[],
): StratifiedComparison[] {
  const difficulties = [...new Set(tasks.map((t) => t.difficulty))] as TaskDifficulty[];
  const results: StratifiedComparison[] = [];

  for (const diff of difficulties) {
    const taskIds = new Set(tasks.filter((t) => t.difficulty === diff).map((t) => t.id));
    const baselineSessions = sessions.filter((s) => taskIds.has(s.taskId) && s.condition === baselineCondition);
    if (baselineSessions.length === 0) continue;

    for (const treatCond of treatmentConditions) {
      const treatSessions = sessions.filter((s) => taskIds.has(s.taskId) && s.condition === treatCond);
      if (treatSessions.length === 0) continue;

      const baseMetrics = aggregateMetrics(baselineSessions);
      const treatMetrics = aggregateMetrics(treatSessions);
      const deltas = computeDeltas(baseMetrics, treatMetrics);
      deltas.tests = computeStatisticalTests(baselineSessions, treatSessions);

      results.push({
        label: diff,
        baselineCondition,
        treatmentCondition: treatCond,
        baseline: baseMetrics,
        treatment: treatMetrics,
        deltas,
      });
    }
  }

  return results;
}

/** @internal Exported for testing */
export function buildStratifiedByCategory(
  sessions: SessionMetrics[],
  tasks: typeof ALL_TASKS,
  baselineCondition: Condition,
  treatmentConditions: Condition[],
): StratifiedComparison[] {
  const categories = [...new Set(tasks.map((t) => t.category))] as TaskCategory[];
  const results: StratifiedComparison[] = [];

  for (const cat of categories) {
    const taskIds = new Set(tasks.filter((t) => t.category === cat).map((t) => t.id));
    const baselineSessions = sessions.filter((s) => taskIds.has(s.taskId) && s.condition === baselineCondition);
    if (baselineSessions.length === 0) continue;

    for (const treatCond of treatmentConditions) {
      const treatSessions = sessions.filter((s) => taskIds.has(s.taskId) && s.condition === treatCond);
      if (treatSessions.length === 0) continue;

      const baseMetrics = aggregateMetrics(baselineSessions);
      const treatMetrics = aggregateMetrics(treatSessions);
      const deltas = computeDeltas(baseMetrics, treatMetrics);
      deltas.tests = computeStatisticalTests(baselineSessions, treatSessions);

      results.push({
        label: cat,
        baselineCondition,
        treatmentCondition: treatCond,
        baseline: baseMetrics,
        treatment: treatMetrics,
        deltas,
      });
    }
  }

  return results;
}

/** @internal Exported for testing */
export function buildSummary(
  sessions: SessionMetrics[],
  baselineCondition: Condition,
  treatmentConditions: Condition[],
): SummaryComparison[] {
  const baselineSessions = sessions.filter((s) => s.condition === baselineCondition);
  if (baselineSessions.length === 0) return [];

  const results: SummaryComparison[] = [];
  for (const treatCond of treatmentConditions) {
    const treatSessions = sessions.filter((s) => s.condition === treatCond);
    if (treatSessions.length === 0) continue;

    const baseMetrics = aggregateMetrics(baselineSessions);
    const treatMetrics = aggregateMetrics(treatSessions);
    const deltas = computeDeltas(baseMetrics, treatMetrics);
    deltas.tests = computeStatisticalTests(baselineSessions, treatSessions);

    results.push({
      baselineCondition,
      treatmentCondition: treatCond,
      baseline: baseMetrics,
      treatment: treatMetrics,
      deltas,
    });
  }

  return results;
}

function emptySummary(): SummaryComparison[] {
  return [];
}

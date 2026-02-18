import { parseArgs } from "node:util";
import { execSync } from "node:child_process";
import { resolve } from "node:path";
import pc from "picocolors";
import { getPricingForModel } from "./cost.js";
import { runBenchmark } from "./runner.js";
import { writeJsonReport, writeMarkdownReport } from "./reporter.js";
import { writeCsvReport } from "./csv-reporter.js";
import { ALL_TASKS, CORE_TASKS } from "./tasks/index.js";
import type { BenchmarkConfig, Condition, PromptStyle } from "./types.js";

const CLARTE_ROOT = resolve(import.meta.dirname, "../../clarte");

function getClarteVersion(): string {
  try {
    return execSync("clarte --version", { encoding: "utf-8", timeout: 5_000 }).trim();
  } catch {
    return "unknown";
  }
}

function getClarteGitSha(): string {
  try {
    return execSync("git rev-parse --short HEAD", {
      cwd: CLARTE_ROOT,
      encoding: "utf-8",
      timeout: 5_000,
    }).trim();
  } catch {
    return "unknown";
  }
}

const HELP = `
${pc.bold("clarte-benchmark")} — Benchmark AI coding tasks with and without context files

${pc.bold("Usage:")}
  npx tsx src/cli.ts [options]

${pc.bold("Options:")}
  --dry-run             Estimate costs without making API calls
  --repo <id>           Filter to specific repo(s) (repeatable)
  --task <id>           Filter to specific task(s) (repeatable)
  --all-tasks           Run all ${ALL_TASKS.length} tasks (default: ${CORE_TASKS.length} core tasks)
  --condition <c>       Filter: with-context | without-context | with-per-file-docs |
                        placebo-random | placebo-minimal | stale-context | misleading-context |
                        with-diff-context | with-brief-context |
                        ablation-{snapshot,conventions,test-mapping,architecture,guidelines,
                        key-files,dead-files,chokepoints,tight-coupling,cross-cutting,
                        instability-feedback,hidden-coupling,hot-files,change-coupling,
                        layer-consistency,structure,low-value-combined} |
                        mcp-both | mcp-inspect-only | mcp-impact-only |
                        with-hooks |
                        delivery-{scoped,hooks,skills,scoped-hooks,hooks-skills,
                        scoped-skills,all,dossier-llm,directory}
  --all-conditions      Run all 26 conditions (default: with-context, without-context, placebo-minimal)
  --prompt-style <s>    Filter: detailed | opaque (default: both)
  --repetitions <n>     Repetitions per combination (default: 7)
  --warmup-reps <n>     Warmup reps to discard (default: 0)
  --seed <n>            Random seed for run order (default: random)
  --max-turns <n>       Max turns per task (default: 25)
  --max-tokens <n>      Max output tokens per turn (default: 16384)
  --model <m>           Model ID (default: claude-sonnet-4-6)
  --output-dir <d>      Output directory (default: results/)
  --max-cost <usd>      Maximum cumulative cost before stopping (e.g., --max-cost 50)
  --early-stop-pairs <n> Min completed pairs before futility/ceiling checks (default: 4)
  --resume              Resume from last checkpoint
  --parallel            Run conditions in parallel (each condition runs sequentially)
  --list-tasks          List all available tasks and exit
  -v, --verbose         Verbose output
  -h, --help            Show help

${pc.bold("Examples:")}
  npx tsx src/cli.ts --dry-run
  npx tsx src/cli.ts --list-tasks
  npx tsx src/cli.ts --task tiny-ts-app:orientation --condition without-context --repetitions 1
  npx tsx src/cli.ts --repo tiny-ts-app --verbose --seed 42
  npx tsx src/cli.ts --repetitions 10 --warmup-reps 1
`;

async function main() {
  const { values } = parseArgs({
    options: {
      "dry-run": { type: "boolean", default: false },
      repo: { type: "string", multiple: true, default: [] },
      task: { type: "string", multiple: true, default: [] },
      condition: { type: "string", multiple: true, default: [] },
      "prompt-style": { type: "string", multiple: true, default: [] },
      repetitions: { type: "string", default: "7" },
      "warmup-reps": { type: "string", default: "0" },
      seed: { type: "string" },
      "max-turns": { type: "string", default: "25" },
      "max-tokens": { type: "string", default: "16384" },
      temperature: { type: "string" },
      model: { type: "string", default: "claude-sonnet-4-6" },
      "output-dir": { type: "string", default: "results" },
      "all-tasks": { type: "boolean", default: false },
      "all-conditions": { type: "boolean", default: false },
      "cache-cooldown": { type: "string", default: "0" },
      "max-cost": { type: "string" },
      "early-stop-pairs": { type: "string", default: "4" },
      resume: { type: "boolean", default: false },
      parallel: { type: "boolean", default: false },
      "list-tasks": { type: "boolean", default: false },
      verbose: { type: "boolean", short: "v", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
    strict: true,
  });

  if (values.help) {
    console.log(HELP);
    process.exit(0);
  }

  if (values["list-tasks"]) {
    console.log(pc.bold("\nAvailable tasks:\n"));
    for (const task of ALL_TASKS) {
      const diff = task.difficulty.padEnd(6);
      const cat = task.category.padEnd(14);
      const style = task.promptStyle.padEnd(8);
      console.log(`  ${pc.cyan(task.id.padEnd(42))} ${pc.dim(diff)} ${pc.dim(cat)} ${pc.dim(style)} ${task.repoId}`);
    }
    console.log(`\n  Total: ${ALL_TASKS.length} tasks\n`);
    process.exit(0);
  }

  const validConditions = new Set<string>([
    "with-context", "without-context", "with-per-file-docs",
    "placebo-random", "placebo-minimal",
    "stale-context", "misleading-context", "with-diff-context", "with-brief-context",
    "ablation-snapshot", "ablation-conventions", "ablation-test-mapping", "ablation-architecture",
    "ablation-guidelines", "ablation-key-files", "ablation-dead-files",
    "ablation-chokepoints", "ablation-tight-coupling", "ablation-cross-cutting",
    "ablation-instability-feedback",
    "ablation-hidden-coupling", "ablation-hot-files", "ablation-change-coupling",
    "ablation-layer-consistency", "ablation-structure", "ablation-low-value-combined",
    "mcp-both", "mcp-inspect-only", "mcp-impact-only",
    "with-hooks",
    "delivery-scoped", "delivery-hooks", "delivery-skills",
    "delivery-scoped-hooks", "delivery-hooks-skills", "delivery-scoped-skills",
    "delivery-all", "delivery-skills-hooks",
    "delivery-progressive",
    "delivery-prompt", "delivery-prompt-skills",
    "delivery-dossier",
    "delivery-dossier-llm",
    "delivery-directory",
    "ablation-keep-core-only",
    "with-negative-framing",
    "behavioral-test-stop",
  ]);
  const explicitConditions = (values.condition ?? []).filter(
    (c): c is Condition => validConditions.has(c),
  );

  const DEFAULT_CONDITIONS: Condition[] = ["with-context", "without-context", "placebo-minimal"];
  const ALL_CONDITIONS: Condition[] = [
    "with-context", "without-context", "with-per-file-docs",
    "placebo-random", "placebo-minimal",
    "stale-context", "misleading-context", "with-diff-context", "with-brief-context",
    "ablation-snapshot", "ablation-conventions", "ablation-test-mapping", "ablation-architecture",
    "ablation-guidelines", "ablation-key-files", "ablation-dead-files",
    "ablation-chokepoints", "ablation-tight-coupling", "ablation-cross-cutting",
    "ablation-instability-feedback",
    "ablation-hidden-coupling", "ablation-hot-files", "ablation-change-coupling",
    "ablation-layer-consistency", "ablation-structure", "ablation-low-value-combined",
    "mcp-both", "mcp-inspect-only", "mcp-impact-only",
    "with-hooks",
    "delivery-scoped", "delivery-hooks", "delivery-skills",
    "delivery-scoped-hooks", "delivery-hooks-skills", "delivery-scoped-skills",
    "delivery-all", "delivery-skills-hooks",
    "delivery-progressive",
    "delivery-prompt", "delivery-prompt-skills",
    "delivery-dossier",
    "delivery-dossier-llm",
    "delivery-directory",
  ];

  let conditionFilter: Condition[];
  if (explicitConditions.length > 0) {
    conditionFilter = explicitConditions;
  } else if (values["all-conditions"]) {
    conditionFilter = ALL_CONDITIONS;
  } else {
    conditionFilter = DEFAULT_CONDITIONS;
  }

  const validPromptStyles = new Set<string>(["detailed", "opaque"]);
  const promptStyleFilter = (values["prompt-style"] ?? []).filter(
    (s): s is PromptStyle => validPromptStyles.has(s),
  );

  const seed = values.seed !== undefined ? parseInt(values.seed, 10) : null;

  const config: BenchmarkConfig = {
    model: values.model!,
    maxTokens: parseInt(values["max-tokens"]!, 10),
    temperature: values.temperature !== undefined ? parseFloat(values.temperature) : 0,
    maxTurns: parseInt(values["max-turns"]!, 10),
    repetitions: parseInt(values.repetitions!, 10),
    warmupReps: parseInt(values["warmup-reps"]!, 10),
    seed,
    pricing: getPricingForModel(values.model!),
    cacheCooldownMs: parseInt(values["cache-cooldown"]!, 10),
    repoFilter: values.repo ?? [],
    taskFilter: (values.task ?? []).length > 0
      ? values.task!
      : values["all-tasks"]
        ? []
        : CORE_TASKS.map((t) => t.id),
    conditionFilter,
    promptStyleFilter,
    dryRun: values["dry-run"]!,
    verbose: values.verbose!,
    outputDir: values["output-dir"]!,
    maxCostUsd: values["max-cost"] !== undefined ? parseFloat(values["max-cost"]) : undefined,
    earlyStopMinPairs: parseInt(values["early-stop-pairs"]!, 10),
    parallel: values.parallel!,
  };

  const clarteVersion = getClarteVersion();
  const gitSha = getClarteGitSha();

  console.log(pc.bold(pc.cyan("\n  clarte-benchmark\n")));
  console.log(pc.dim(`  clarte ${clarteVersion} (${gitSha})`));
  console.log();

  const report = await runBenchmark(config, {
    resume: values.resume!,
    clarteVersion,
    gitSha,
  });

  if (!config.dryRun && report.sessions.length > 0) {
    const jsonPath = await writeJsonReport(report, config.outputDir);
    const mdPath = await writeMarkdownReport(report, config.outputDir);
    const csvPath = await writeCsvReport(report, config.outputDir);

    console.log(pc.bold("\nReports written:"));
    console.log(`  JSON:     ${jsonPath}`);
    console.log(`  Markdown: ${mdPath}`);
    console.log(`  CSV:      ${csvPath}`);
    console.log();
  }
}

main().catch((err) => {
  console.error(pc.red(`Fatal: ${(err as Error).message}`));
  process.exit(1);
});

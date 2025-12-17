# clarte-benchmark

Paired A/B benchmark measuring how [Clart&eacute;](https://github.com/michaelabrt/clarte)-generated context files affect AI coding agent cost, speed and correctness.

Runs identical coding tasks across multiple conditions, then compares cost, speed, token usage, tool calls and correctness with proper statistical testing.

## Results

### Claude Sonnet 4.6 - 9 opaque tasks, 3 conditions, 5 repetitions (135 sessions)

| Metric | Without Context | With Context | Delta | p-adj | Effect |
|--------|----------------|--------------|-------|-------|--------|
| Cost (median) | $1.08 | **$0.45** | **-58.5%** | <0.001 | medium |
| Input tokens (median) | 272K | **108K** | **-60.4%** | <0.001 | large |
| Turns (median) | 16 | **11.5** | **-28.1%** | <0.001 | medium |
| Duration (median) | 130s | **98s** | **-24.8%** | <0.001 | small |
| Pass rate | 100% | 93% | -7pp | 0.492 | - |

Aggregate statistics are from the 6-task batch (90 sessions) which was run as a single report with full statistical testing. The 3 ecommerce tasks were run in a separate batch and are included in the per-task breakdown below.

#### Placebo control

A placebo condition uses a generic context file (project name, language, test framework, but no structural analysis). This controls for the effect of simply having additional system prompt content.

| Metric | Without Context | Placebo (Minimal) | Delta | p-adj | Effect |
|--------|----------------|-------------------|-------|-------|--------|
| Cost (median) | $1.08 | $1.06 | -1.3% | 0.359 | negligible |
| Input tokens (median) | 272K | 269K | -1.3% | 0.145 | negligible |
| Turns (median) | 16 | 14 | -12.5% | 0.083 | small |

The placebo shows no significant cost or token reduction, confirming that the improvement comes from Clarté's structural analysis, not from having any system prompt content.

#### Per-task breakdown

| Task | Repo | Difficulty | Cost Δ | Turns (base → treat) | Pass (base → treat) |
|------|------|-----------|--------|----------------------|---------------------|
| test-date-utils | large-ts-project | easy | **-58.2%** | 16 → 10 | 100% → 100% |
| add-pagination | medium-ts-api | medium | **-48.3%** | 17 → 12 | 100% → 60% |
| add-product-search | ecommerce-api | medium | **-38.5%** | 25 → 20 | 100% → 60% |
| test-posts-resource | medium-ts-api | medium | **-37.0%** | 12 → 9 | 100% → 100% |
| fix-order-tax | ecommerce-api | medium | **-32.7%** | 9 → 7 | 100% → 100% |
| multi-file-error-refactor | medium-ts-api | hard | **-30.5%** | 23 → 19 | 100% → 100% |
| fix-relative-time | large-ts-project | medium | **-26.5%** | 20 → 17 | 100% → 100% |
| fix-task-transition | large-ts-project | medium | **-13.0%** | 8 → 7 | 100% → 100% |
| test-payment-service | ecommerce-api | medium | +7.6% | 11 → 13 | 80% → 100% |

8 of 9 tasks show cost reduction with context. The effect is largest on tasks requiring broad codebase exploration (test-date-utils, add-product-search) and smallest on tasks where the fix location is quickly discoverable (fix-task-transition). The one outlier (test-payment-service, +7.6%) is a test-writing task on a small codebase where the agent finds the target file quickly regardless of context.

The placebo *hurts* on some tasks: multi-file-error-refactor (+104% cost) and test-date-utils (+20% cost), likely because irrelevant context consumes tokens without directing the agent productively.

#### By category

| Category | Cost Δ | p-adj | Effect |
|----------|--------|-------|--------|
| test-writing | **-51.8%** | 0.044 | large |
| add-feature | **-48.3%** | n<10 | large |
| refactor | **-30.5%** | n<10 | large |
| bug-fix | **-23.8%** | 0.044 | large |

### Claude Haiku 4.5 - 3 tasks, 7 repetitions (127 sessions)

| Metric | Without Context | With Context | Delta | Significance |
|--------|----------------|--------------|-------|--------------|
| Pass rate | 86% | **95%** | +9pp | - |
| Turns (median) | 19 | **14** | -26% | p<0.001, medium effect |
| Cost (median) | $0.35 | **$0.29** | -15% | n.s. |

The effect holds across model tiers. Sonnet shows larger absolute savings because its higher per-token cost ($3/$15 vs $1/$5) amplifies the token reduction.

Full reports with session-level data are in `results/`.

## How It Works

The benchmark agent has the same tool set as a real AI coding assistant:

| Tool | Description |
|------|-------------|
| `read` | Read file contents |
| `write` | Create or overwrite files |
| `edit` | String replacement edits |
| `glob` | Find files by pattern |
| `grep` | Search file contents |
| `bash` | Execute shell commands (sandboxed) |

For each task, the harness:

1. Clones the fixture repository to a temporary workspace
2. Runs `npm install`
3. Gives the agent the task prompt under the selected condition (see below)
4. Lets the agent work for up to 25 turns (tool calls execute in parallel)
5. Evaluates the result against task-specific criteria (content match, test pass, function behavior, typecheck)
6. Records tokens, cost, duration, tool call patterns and pass/fail
7. Computes statistical significance and effect sizes

Each combination is repeated multiple times (default: 7) with randomized condition ordering to eliminate temporal bias. Optional warmup reps can be discarded. Results are aggregated with median and BCa bootstrap confidence intervals, and deltas are tested for statistical significance.

## Conditions

Each task runs under one or more experimental conditions to isolate what drives performance differences:

| Condition | What the agent gets |
|-----------|-------------------|
| `without-context` | Task prompt only (baseline) |
| `with-context` | Runs `clarte --force`, injects the generated `CLAUDE.md` into the system prompt |
| `with-diff-context` | Injects diff-mode context (`clarte --diff`) scoped to changed files |
| `with-print-context` | Injects compact print-mode output (`clarte print`) |
| `placebo-random` | Injects a random, irrelevant context file (controls for prompt length effects) |
| `placebo-minimal` | Injects a minimal stub context file (controls for structural priming) |
| `stale-context` | Injects a Clart&eacute; context generated from an older commit |
| `misleading-context` | Injects a context file from a different project entirely |

The placebo and adversarial conditions test whether improvements come from the actual content of the context file or just from having extra text in the prompt.

## Tasks

| Task | Repo | Category | Difficulty | What It Tests |
|------|------|----------|------------|---------------|
| `bug-fix-retry` | medium-ts-api | bug-fix | medium | Find and fix an off-by-one in exponential backoff retry logic |
| `add-pagination` | medium-ts-api | add-feature | medium | Add cursor-based pagination to the users resource |
| `add-request-timeout` | medium-ts-api | add-feature | medium | Add configurable request timeout with error type |
| `multi-file-error-refactor` | medium-ts-api | refactor | hard | Centralize scattered error handling across multiple files |
| `add-request-batching` | medium-ts-api | add-feature | hard | Add concurrent request batching with error handling |
| `test-posts-resource` | medium-ts-api | test-writing | medium | Write tests for an untested API resource module |
| `fix-relative-time` | large-ts-project | bug-fix | medium | Fix off-by-one in date utility at day boundaries |
| `fix-task-transition` | large-ts-project | bug-fix | medium | Fix task service status transition validation |
| `test-notification-service` | large-ts-project | test-writing | medium | Write tests for the notification service |
| `test-date-utils` | large-ts-project | test-writing | easy | Write tests for the date utility module |
| `test-disabled-colors` | picocolors | test-writing | medium | Test the `createColors(false)` disabled code path |
| `test-tty-detection` | picocolors | test-writing | medium | Test TTY-based color detection (gap in existing test suite) |

Each task has both a **detailed** variant (names files, functions, symptoms) and an **opaque** variant (deliberately vague; the agent must explore to find where to work). Use `--prompt-style detailed` or `--prompt-style opaque` to filter. Total: 24 tasks (12 detailed + 12 opaque).

Each task has multiple evaluators (file existence, content matching, test execution, test count, function behavior, typecheck) to prevent false positives.

## Setup

```bash
npm install
```

Requires `ANTHROPIC_API_KEY` environment variable.

## Usage

### Dry run (cost estimate)

```bash
npm run bench:dry
```

### List available tasks

```bash
npm run bench -- --list-tasks
```

### Single task

```bash
npm run bench -- --task medium-ts-api:bug-fix-retry --repetitions 1 -v
```

### Full benchmark

```bash
npm run bench
```

### Full benchmark with warmup and deterministic seed

```bash
npm run bench -- --repetitions 10 --warmup-reps 1 --seed 42
```

### Compare two reports

```bash
npm run bench:compare -- results/benchmark-v1.0.0-2026-02-15.json results/benchmark-v1.1.0-2026-02-20.json
```

### Resume after crash

```bash
npm run bench -- --resume
```

### Options

```
--dry-run             Estimate costs without making API calls
--repo <id>           Filter to specific repo(s) (repeatable)
--task <id>           Filter to specific task(s) (repeatable)
--condition <c>       Filter by condition (see Conditions table)
--prompt-style <s>    Filter: detailed | opaque (default: both)
--repetitions <n>     Repetitions per combination (default: 7)
--warmup-reps <n>     Warmup reps to discard (default: 0)
--seed <n>            Random seed for run order (default: random)
--max-turns <n>       Max turns per task (default: 25)
--max-tokens <n>      Max output tokens per turn (default: 4096)
--model <m>           Model ID (default: claude-sonnet-4-5-20250929)
--output-dir <d>      Output directory (default: results/)
--resume              Resume from last checkpoint
--list-tasks          List all available tasks and exit
-v, --verbose         Verbose output
```

## Metrics

| Metric | Description |
|--------|-------------|
| **Input tokens** | Total input tokens consumed (prompt + context + tool results) |
| **Output tokens** | Total output tokens generated by the model |
| **Cost** | API cost in USD based on model pricing |
| **Duration** | Wall-clock time from first API call to task completion |
| **Turns** | Number of model invocations (each turn = one API call) |
| **Exploration calls** | Read-only tool calls: `read`, `glob`, `grep`, exploratory `bash` |
| **Editing calls** | Mutating tool calls: `write`, `edit`, file-modifying `bash` |
| **Execution calls** | Test/build tool calls: `bash` running tests, type-checking, installing |
| **Unique files read** | Distinct files read during the session |
| **Files read, never edited** | Files read but never subsequently written to or edited |
| **Redundant file reads** | Number of times a file was re-read (same path read more than once) |
| **Cache hit rate** | Fraction of input tokens served from cache: `cacheRead / (cacheRead + input)` |
| **Pass rate** | Percentage of runs that pass all evaluators |
| **Score** | Partial credit (0.0-1.0) based on fraction of evaluators passed |

## Reports

Reports are saved to `results/` as versioned files:

- `benchmark-v{clarteVersion}-{date}.json` -- Full machine-readable data
- `benchmark-v{clarteVersion}-{date}.md` -- Human-readable markdown with tables

Each report includes system metadata (Node version, OS, CPU, memory), the Clart&eacute; version and git SHA, confidence intervals, p-values and effect sizes for all comparisons. Results are stratified by difficulty and category when multiple strata exist.

## Evaluators

| Type | Description |
|------|-------------|
| `file-exists` | Check that a file exists (or doesn't) |
| `content-match` | Regex pattern match against file contents |
| `test-pass` | Run a test command and check exit code |
| `test-count` | Verify minimum number of passing tests |
| `function-behavior` | Execute a function with known inputs and verify output |
| `typecheck` | Run `tsc --noEmit` and verify no type errors |
| `diff-check` | Verify expected files were modified via `git diff` |
| `coverage-minimum` | Validate test coverage meets a minimum threshold |

<details>
<summary><strong>Statistical Methods</strong></summary>

| Method | Purpose |
|--------|---------|
| **Wilcoxon signed-rank** | Primary paired test for metric differences (sessions matched by taskId + repetition) |
| **Mann-Whitney U** | Fallback unpaired test when < 5 pairs can be matched |
| **Fisher's exact** | Test significance of pass rate differences |
| **BCa bootstrap CI** | 95% confidence intervals for medians (10,000 resamples) |
| **Cliff's delta** | Non-parametric effect size (negligible/small/medium/large) |
| **Benjamini-Hochberg** | FDR correction across all tests within a report |

</details>

## Development

```bash
npm test          # Unit tests (272 tests)
npm run typecheck # Type checking
```

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the full stabilization plan. 8/20 items completed. Blocking items remaining: add real OSS repos (1.3), design harder tasks (1.4), validation run (1.7). Cost and quality improvements are independent and can be done in any order.

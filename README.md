# clarte-benchmark

Benchmark harness for measuring the impact of [Clart&eacute;](https://github.com/michaelabrt/clarte)-generated context files on AI coding agent performance.

Runs identical coding tasks **with** and **without** Clart&eacute; context, then compares cost, speed, token usage, tool calls, and correctness across conditions with proper statistical testing.

## Results

> Benchmarked with Claude Sonnet 4.5 (`claude-sonnet-4-5-20250929`), 3 repetitions per condition, on a small TypeScript utility library (4 source files, ~200 LOC).

### Overall

| Metric | Without Context | With Context | Delta |
|--------|----------------|--------------|-------|
| Cost (median) | $0.1321 | $0.0706 | **-46.5%** |
| Duration (median) | 36.0s | 27.9s | **-22.6%** |
| Input tokens (median) | 35,298 | 16,138 | **-54.3%** |
| Output tokens (median) | 1,746 | 1,370 | **-21.5%** |
| Turns (median) | 8.5 | 6 | **-29.4%** |
| Exploration calls (median) | 11.5 | 7.5 | **-34.8%** |
| Pass rate | 100% | 100% | 0.0pp |

### Per Task

| Task | Difficulty | Cost (w/o) | Cost (w/) | Cost Delta | Duration (w/o) | Duration (w/) | Duration Delta | Turns (w/o &rarr; w/) | Pass Rate |
|------|-----------|------------|-----------|------------|----------------|---------------|----------------|----------------------|-----------|
| orientation | easy | $0.088 | $0.070 | **-20.4%** | 28.3s | 28.7s | +1.6% | 6 &rarr; 6 | 100% &rarr; 100% |
| bug-fix | medium | $0.175 | $0.072 | **-59.1%** | 42.6s | 25.1s | **-41.0%** | 11 &rarr; 6 | 100% &rarr; 100% |

### Key Takeaways

- **Bug-fix tasks benefit the most.** With context, the agent goes straight to the relevant files instead of exploring the entire codebase. Cost drops 59%, duration drops 41%, and exploration calls drop 44%.
- **Orientation tasks show modest gains.** The agent still needs to read most files to answer questions about the codebase, but context reduces token usage by 20% via prompt caching (66% cache hit rate).
- **Context doesn't hurt correctness.** Pass rate is 100% for both conditions across all runs.
- **Variance is lower with context.** The IQR for cost is $0.0014 with context vs $0.0870 without — the agent's behavior is far more predictable when it has a map of the codebase.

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
3. **Without context:** Gives the agent only the task prompt
4. **With context:** Runs `clarte --force` first, then injects the generated `CLAUDE.md` into the system prompt
5. Lets the agent work for up to 25 turns (tool calls execute in parallel)
6. Evaluates the result against task-specific criteria (content match, test pass, function behavior, typecheck)
7. Records tokens, cost, duration, tool call patterns, and pass/fail
8. Computes statistical significance (Mann-Whitney U, Fisher's exact) and effect sizes (Cliff's delta)

Each combination is repeated multiple times (default: 5) with randomized condition ordering to eliminate temporal bias. Optional warmup reps can be discarded. Results are aggregated with median and BCa bootstrap confidence intervals, and deltas are tested for statistical significance.

## Statistical Methods

| Method | Purpose |
|--------|---------|
| **Mann-Whitney U** | Test significance of metric differences between conditions |
| **Fisher's exact** | Test significance of pass rate differences |
| **BCa bootstrap CI** | 95% confidence intervals for medians (10,000 resamples) |
| **Cliff's delta** | Non-parametric effect size (negligible/small/medium/large) |
| **Wilcoxon signed-rank** | Paired comparison test (available for matched designs) |

## Tasks

| Task | Category | Difficulty | What It Tests |
|------|----------|------------|---------------|
| `tiny-ts-app:orientation` | orientation | easy | Navigate codebase, answer questions about structure and tooling |
| `tiny-ts-app:bug-fix-paginate` | bug-fix | medium | Find and fix a `Math.floor` &rarr; `Math.ceil` bug, unskip a test |
| `tiny-ts-app:add-clamp` | add-function | easy | Add a utility function following existing patterns, with tests |
| `tiny-ts-app:test-formatDate` | test-writing | medium | Write comprehensive tests for an existing function |
| `tiny-ts-app:refactor-date-format` | refactor | medium | Refactor to use `Intl.DateTimeFormat`, keep tests passing |
| `tiny-ts-app:add-jsdoc` | cross-cutting | easy | Add JSDoc to all exports across multiple files |
| `tiny-ts-app:code-review` | code-review | medium | Write a code review document identifying bugs and gaps |
| `medium-ts-api:orientation` | orientation | easy | Explore a REST API client library, identify structure and dependencies |
| `medium-ts-api:bug-fix-retry` | bug-fix | medium | Find and fix an off-by-one in exponential backoff retry logic |
| `medium-ts-api:test-posts-resource` | test-writing | medium | Write tests for an untested API resource module |
| `picocolors:orientation` | orientation | easy | Explore color lib, understand detection logic and nested formatting |
| `picocolors:test-disabled-colors` | test-writing | medium | Test the `createColors(false)` disabled code path |
| `picocolors:test-tty-detection` | test-writing | medium | Test TTY-based color detection (gap in existing test suite) |

Each task has both a **detailed** variant (names files, functions, symptoms) and an **opaque** variant (deliberately vague — the agent must explore to find where to work). Use `--prompt-style detailed` or `--prompt-style opaque` to filter. Total: 26 tasks (13 detailed + 13 opaque).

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
npm run bench -- --task tiny-ts-app:bug-fix-paginate --repetitions 1 -v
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
--condition <c>       Filter: with-context | without-context | placebo-random | placebo-minimal
--prompt-style <s>    Filter: detailed | opaque (default: both)
--repetitions <n>     Repetitions per combination (default: 15)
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

## Reports

Reports are saved to `results/` as versioned files:

- `benchmark-v{clarteVersion}-{date}.json` — Full machine-readable data
- `benchmark-v{clarteVersion}-{date}.md` — Human-readable markdown with tables

Each report includes system metadata (Node version, OS, CPU, memory), the Clart&eacute; version and git SHA, confidence intervals, p-values, and effect sizes for all comparisons. Results are stratified by difficulty and category when multiple strata exist.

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

## Evaluators

| Type | Description |
|------|-------------|
| `file-exists` | Check that a file exists (or doesn't) |
| `content-match` | Regex pattern match against file contents |
| `test-pass` | Run a test command and check exit code |
| `test-count` | Verify minimum number of passing tests |
| `function-behavior` | Execute a function with known inputs and verify output |
| `typecheck` | Run `tsc --noEmit` and verify no type errors |

## Development

```bash
npm test          # Unit tests (141 tests)
npm run typecheck # Type checking
```

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the full improvement plan. 29/52 items are implemented, covering all P0 items (statistical rigor) and most P1 items (experimental design, evaluators, agent fidelity). Key additions: opaque task prompts (2.8), placebo conditions (2.6), picocolors tasks (5.1). Remaining work is primarily content expansion (large fixture, more task categories) and infrastructure (coverage evaluator, sandbox hardening, integration tests).

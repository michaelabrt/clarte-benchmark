import type { EvaluatorType, Evaluator, EvaluatorConfig, EvaluationResult } from "../types.js";
import { evaluate as fileExists } from "./file-exists.js";
import { evaluate as contentMatch } from "./content-match.js";
import { evaluate as globContentMatch } from "./glob-content-match.js";
import { evaluate as testPass } from "./test-pass.js";
import { evaluate as testCount } from "./test-count.js";
import { evaluate as functionBehavior } from "./function-behavior.js";
import { evaluate as typecheck } from "./typecheck.js";
import { evaluate as coverageMinimum } from "./coverage-minimum.js";
import { evaluate as diffCheck } from "./diff-check.js";
import { evaluate as hiddenTestPass } from "./hidden-test-pass.js";

const EVALUATORS: Record<EvaluatorType, Evaluator> = {
  "file-exists": fileExists,
  "content-match": contentMatch,
  "glob-content-match": globContentMatch,
  "test-pass": testPass,
  "test-count": testCount,
  "function-behavior": functionBehavior,
  "typecheck": typecheck,
  "coverage-minimum": coverageMinimum,
  "diff-check": diffCheck,
  "hidden-test-pass": hiddenTestPass,
};

/** Evaluator types ordered fast→slow for fail-fast logging */
const EVALUATOR_PRIORITY: EvaluatorType[] = [
  "file-exists",        // ~1ms — filesystem check
  "content-match",      // ~10ms — regex on single file
  "glob-content-match", // ~50ms — regex across glob-matched files
  "diff-check",         // ~100ms — git diff
  "function-behavior", // ~1-5s — runs a Node script
  "test-count",      // ~30-60s — runs test suite
  "test-pass",       // ~30-60s — runs test suite
  "typecheck",       // ~10-60s — runs tsc
  "coverage-minimum", // ~60s+ — runs tests with coverage
  "hidden-test-pass", // ~60s+ — copies hidden tests, runs, cleans up
];

function priorityOf(type: EvaluatorType): number {
  const idx = EVALUATOR_PRIORITY.indexOf(type);
  return idx === -1 ? EVALUATOR_PRIORITY.length : idx;
}

export async function runEvaluators(
  workDir: string,
  configs: EvaluatorConfig[],
): Promise<EvaluationResult> {
  const sorted = [...configs].sort(
    (a, b) => priorityOf(a.type) - priorityOf(b.type),
  );

  const criteria = [];
  for (const config of sorted) {
    const evaluator = EVALUATORS[config.type];
    criteria.push(await evaluator(workDir, config.params));
  }

  const passed = criteria.every((c) => c.passed);
  const score = criteria.length > 0
    ? criteria.filter((c) => c.passed).length / criteria.length
    : 1;

  return { passed, score, criteria };
}

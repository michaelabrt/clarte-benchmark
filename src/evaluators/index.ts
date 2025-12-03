import type { EvaluatorType, Evaluator, EvaluatorConfig, EvaluationResult } from "../types.js";
import { evaluate as fileExists } from "./file-exists.js";
import { evaluate as contentMatch } from "./content-match.js";
import { evaluate as testPass } from "./test-pass.js";
import { evaluate as testCount } from "./test-count.js";
import { evaluate as functionBehavior } from "./function-behavior.js";
import { evaluate as typecheck } from "./typecheck.js";
import { evaluate as coverageMinimum } from "./coverage-minimum.js";
import { evaluate as diffCheck } from "./diff-check.js";

const EVALUATORS: Record<EvaluatorType, Evaluator> = {
  "file-exists": fileExists,
  "content-match": contentMatch,
  "test-pass": testPass,
  "test-count": testCount,
  "function-behavior": functionBehavior,
  "typecheck": typecheck,
  "coverage-minimum": coverageMinimum,
  "diff-check": diffCheck,
};

export async function runEvaluators(
  workDir: string,
  configs: EvaluatorConfig[],
): Promise<EvaluationResult> {
  const criteria = await Promise.all(
    configs.map((config) => {
      const evaluator = EVALUATORS[config.type];
      return evaluator(workDir, config.params);
    }),
  );

  const passed = criteria.every((c) => c.passed);
  const score = criteria.length > 0
    ? criteria.filter((c) => c.passed).length / criteria.length
    : 1;

  return { passed, score, criteria };
}

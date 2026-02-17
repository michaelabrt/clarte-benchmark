import type { TaskDefinition } from "../types.js";
import { BUG_FIX_TASKS } from "./bug-fix.js";
import { ADD_FEATURE_TASKS } from "./add-feature.js";
import { HARD_TASKS } from "./hard.js";
import { TEST_WRITING_TASKS } from "./test-writing.js";
import { LARGE_PROJECT_TASKS } from "./large-project.js";
import { ZOD_TASKS } from "./zod.js";
import { ECOMMERCE_TASKS } from "./ecommerce.js";
import { NESTJS_TASKS } from "./nestjs.js";
import { QUALITY_TASKS } from "./quality.js";

export const ALL_TASKS: TaskDefinition[] = [
  ...BUG_FIX_TASKS,
  ...ADD_FEATURE_TASKS,
  ...HARD_TASKS,
  ...TEST_WRITING_TASKS,
  ...LARGE_PROJECT_TASKS,
  ...ZOD_TASKS,
  ...ECOMMERCE_TASKS,
  ...NESTJS_TASKS,
  ...QUALITY_TASKS,
];

/**
 * Core task subset: 6 pairs (12 tasks) covering all repos, categories, and difficulties.
 * Used by default for cost-efficient runs. Use --all-tasks for the full 24.
 */
const CORE_TASK_IDS = new Set([
  // easy / test-writing / large-ts-project
  "large-ts-project:test-date-utils",
  "large-ts-project:test-date-utils:opaque",
  // medium / bug-fix / large-ts-project
  "large-ts-project:fix-task-transition",
  "large-ts-project:fix-task-transition:opaque",
  // medium / add-feature / medium-ts-api
  "medium-ts-api:add-pagination",
  "medium-ts-api:add-pagination:opaque",
  // medium / test-writing / medium-ts-api
  "medium-ts-api:test-posts-resource",
  "medium-ts-api:test-posts-resource:opaque",
  // hard / refactor / medium-ts-api
  "medium-ts-api:multi-file-error-refactor",
  "medium-ts-api:multi-file-error-refactor:opaque",
  // medium / bug-fix / large-ts-project
  "large-ts-project:fix-relative-time",
  "large-ts-project:fix-relative-time:opaque",
  // medium / bug-fix / ecommerce-api
  "ecommerce-api:fix-order-tax",
  "ecommerce-api:fix-order-tax:opaque",
  // medium / test-writing / ecommerce-api
  "ecommerce-api:test-payment-service",
  "ecommerce-api:test-payment-service:opaque",
  // medium / add-feature / ecommerce-api
  "ecommerce-api:add-product-search",
  "ecommerce-api:add-product-search:opaque",
]);

export const CORE_TASKS: TaskDefinition[] = ALL_TASKS.filter((t) =>
  CORE_TASK_IDS.has(t.id),
);

export function getTask(id: string): TaskDefinition | undefined {
  return ALL_TASKS.find((t) => t.id === id);
}

export function getTasksForRepo(repoId: string): TaskDefinition[] {
  return ALL_TASKS.filter((t) => t.repoId === repoId);
}

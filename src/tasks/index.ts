import type { TaskDefinition } from "../types.js";
import { ORIENTATION_TASKS } from "./orientation.js";
import { BUG_FIX_TASKS } from "./bug-fix.js";
import { ADD_FUNCTION_TASKS } from "./add-function.js";
import { ADD_FEATURE_TASKS } from "./add-feature.js";
import { REFACTOR_TASKS } from "./refactor.js";
import { CROSS_CUTTING_TASKS } from "./cross-cutting.js";
import { TEST_WRITING_TASKS } from "./test-writing.js";
import { CODE_REVIEW_TASKS } from "./code-review.js";
import { PICOCOLORS_TASKS } from "./picocolors.js";

export const ALL_TASKS: TaskDefinition[] = [
  ...ORIENTATION_TASKS,
  ...BUG_FIX_TASKS,
  ...ADD_FUNCTION_TASKS,
  ...ADD_FEATURE_TASKS,
  ...REFACTOR_TASKS,
  ...CROSS_CUTTING_TASKS,
  ...TEST_WRITING_TASKS,
  ...CODE_REVIEW_TASKS,
  ...PICOCOLORS_TASKS,
];

export function getTask(id: string): TaskDefinition | undefined {
  return ALL_TASKS.find((t) => t.id === id);
}

export function getTasksForRepo(repoId: string): TaskDefinition[] {
  return ALL_TASKS.filter((t) => t.repoId === repoId);
}

import type { TaskDefinition } from "../types.js";
import { BUG_FIX_TASKS } from "./bug-fix.js";
import { ADD_FEATURE_TASKS } from "./add-feature.js";
import { HARD_TASKS } from "./hard.js";
import { TEST_WRITING_TASKS } from "./test-writing.js";
import { LARGE_PROJECT_TASKS } from "./large-project.js";
import { PICOCOLORS_TASKS } from "./picocolors.js";

export const ALL_TASKS: TaskDefinition[] = [
  ...BUG_FIX_TASKS,
  ...ADD_FEATURE_TASKS,
  ...HARD_TASKS,
  ...TEST_WRITING_TASKS,
  ...LARGE_PROJECT_TASKS,
  ...PICOCOLORS_TASKS,
];

export function getTask(id: string): TaskDefinition | undefined {
  return ALL_TASKS.find((t) => t.id === id);
}

export function getTasksForRepo(repoId: string): TaskDefinition[] {
  return ALL_TASKS.filter((t) => t.repoId === repoId);
}

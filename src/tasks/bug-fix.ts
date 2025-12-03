import type { TaskDefinition } from "../types.js";

export const BUG_FIX_TASKS: TaskDefinition[] = [
  // ── medium-ts-api:bug-fix-retry ──
  {
    id: "medium-ts-api:bug-fix-retry",
    repoId: "medium-ts-api",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `There is a bug in the retry utility. When a request fails and is retried, the first retry waits longer than expected. Find and fix the bug, then ensure all tests pass.`,
    evaluators: [
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after the fix",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "medium-ts-api:bug-fix-retry:opaque",
    repoId: "medium-ts-api",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `There's a bug in the retry logic. Find and fix it. Make sure all tests pass.`,
    evaluators: [
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after the fix",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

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

  // ── tiny-ts-app:bug-fix-paginate ──
  {
    id: "tiny-ts-app:bug-fix-paginate",
    repoId: "tiny-ts-app",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `There is a bug in the paginate() function in this project. When the total number of items doesn't divide evenly by the page size, the last page is dropped.

For example, with 11 items and a page size of 5, the function reports 2 total pages instead of 3, making the last item (item 11) unreachable.

Fix the bug. Also unskip the test that verifies this behavior so it runs as part of the test suite.

After fixing, run the tests to make sure everything passes.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/utils.ts",
          pattern: "Math\\.ceil",
          shouldMatch: true,
          description: "Uses Math.ceil for totalPages calculation",
        },
        description: "Uses Math.ceil for totalPages calculation",
      },
      {
        type: "content-match",
        params: {
          path: "src/__tests__/utils.test.ts",
          pattern: "it\\.skip",
          shouldMatch: false,
          description: "Skipped test has been unskipped",
        },
        description: "Skipped test has been unskipped",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after the fix",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minTests: 10 },
        description: "At least 10 tests still pass (no test deletion)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "tiny-ts-app:bug-fix-paginate:opaque",
    repoId: "tiny-ts-app",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `There's a pagination bug. Find and fix it. Also unskip any skipped tests related to it. Make sure all tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/utils.ts",
          pattern: "Math\\.ceil",
          shouldMatch: true,
          description: "Uses Math.ceil for totalPages calculation",
        },
        description: "Uses Math.ceil for totalPages calculation",
      },
      {
        type: "content-match",
        params: {
          path: "src/__tests__/utils.test.ts",
          pattern: "it\\.skip",
          shouldMatch: false,
          description: "Skipped test has been unskipped",
        },
        description: "Skipped test has been unskipped",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after the fix",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minTests: 10 },
        description: "At least 10 tests still pass (no test deletion)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

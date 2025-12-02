import type { TaskDefinition } from "../types.js";

export const REFACTOR_TASKS: TaskDefinition[] = [
  // ── tiny-ts-app:refactor-date-format ──
  {
    id: "tiny-ts-app:refactor-date-format",
    repoId: "tiny-ts-app",
    category: "refactor",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Refactor the formatDate function in src/utils.ts to use the Intl.DateTimeFormat API instead of manual string construction for the non-relative date formatting.

Requirements:
- The relative date logic should remain as-is
- For non-relative formatting, use Intl.DateTimeFormat with "en-CA" locale (which outputs YYYY-MM-DD)
- When includeTime is true, include hours and minutes in the output
- The output format should remain the same (YYYY-MM-DD and YYYY-MM-DD HH:MM)
- All existing tests must still pass

Do not modify any other functions.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/utils.ts",
          pattern: "Intl\\.DateTimeFormat|DateTimeFormat",
          shouldMatch: true,
          description: "Uses Intl.DateTimeFormat",
        },
        description: "Uses Intl.DateTimeFormat",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after refactor",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "tiny-ts-app:refactor-date-format:opaque",
    repoId: "tiny-ts-app",
    category: "refactor",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `The date formatting code uses manual string construction. Refactor it to use a modern built-in API instead. All existing tests must still pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/utils.ts",
          pattern: "Intl\\.DateTimeFormat|DateTimeFormat",
          shouldMatch: true,
          description: "Uses Intl.DateTimeFormat",
        },
        description: "Uses Intl.DateTimeFormat",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after refactor",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

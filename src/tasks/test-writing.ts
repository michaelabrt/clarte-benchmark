import type { TaskDefinition } from "../types.js";

export const TEST_WRITING_TASKS: TaskDefinition[] = [
  // ── medium-ts-api:test-posts-resource ──
  {
    id: "medium-ts-api:test-posts-resource",
    repoId: "medium-ts-api",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `The posts API resource has no tests. Write comprehensive tests for it following the existing test patterns. Ensure all tests pass.`,
    evaluators: [
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "medium-ts-api:test-posts-resource:opaque",
    repoId: "medium-ts-api",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `One of the API resources has no tests. Find it and write comprehensive tests following the existing patterns. Ensure all tests pass.`,
    evaluators: [
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── tiny-ts-app:test-formatDate ──
  {
    id: "tiny-ts-app:test-formatDate",
    repoId: "tiny-ts-app",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Write comprehensive tests for the formatDate function in src/utils.ts.

The tests should cover:
- Default formatting (date only, YYYY-MM-DD format)
- The includeTime option (should append HH:MM)
- The relative option (should return "X days ago", "X hours ago", etc.)
- Edge cases like "just now" for very recent dates

Add the tests to the existing test file at src/__tests__/utils.test.ts, following the existing test patterns.

Make sure all tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/__tests__/utils.test.ts",
          pattern: "formatDate",
          shouldMatch: true,
          description: "Tests for formatDate exist",
        },
        description: "Tests for formatDate exist",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "tiny-ts-app:test-formatDate:opaque",
    repoId: "tiny-ts-app",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `The date formatting utility has no tests. Write comprehensive tests for it. Make sure all tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/__tests__/utils.test.ts",
          pattern: "formatDate",
          shouldMatch: true,
          description: "Tests for formatDate exist",
        },
        description: "Tests for formatDate exist",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

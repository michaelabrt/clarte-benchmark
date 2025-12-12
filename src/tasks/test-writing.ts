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
        type: "file-exists",
        params: { path: "src/__tests__/posts.test.ts" },
        description: "Posts test file was created",
      },
      {
        type: "content-match",
        params: {
          path: "src/__tests__/posts.test.ts",
          pattern: "PostsResource|posts",
        },
        description: "Test file references posts resource",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: {
          command: "npx vitest run src/__tests__/posts.test.ts",
          minimum: 3,
        },
        description: "At least 3 posts tests written",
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
        type: "test-count",
        params: {
          command: "npx vitest run",
          minimum: 33,
        },
        description: "At least 33 total tests (30 existing + 3 new)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

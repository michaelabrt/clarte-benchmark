import type { TaskDefinition } from "../types.js";

export const HARD_TASKS: TaskDefinition[] = [
  // ── medium-ts-api:multi-file-error-refactor ──
  {
    id: "medium-ts-api:multi-file-error-refactor",
    repoId: "medium-ts-api",
    category: "refactor",
    difficulty: "hard",
    promptStyle: "detailed",
    prompt: `Refactor the error handling across the API client to use a centralized error mapper.

Requirements:
- Create a new \`error-mapper.ts\` utility that maps HTTP status codes to the appropriate error classes
- Refactor \`client.ts\` to use the error mapper instead of inline status checks
- Refactor \`retry.ts\` to use \`isRetryable()\` from errors.ts instead of duplicating retry logic
- Ensure the error mapper handles all existing error types: RateLimitError, AuthenticationError, NotFoundError, ValidationError
- Add a catch-all for unrecognized status codes
- All existing tests must still pass
- Project must type-check cleanly`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/error-mapper.ts" },
        description: "error-mapper.ts was created",
      },
      {
        type: "diff-check",
        params: {
          expectedModified: ["src/client.ts", "src/error-mapper.ts"],
          description: "Agent modified client.ts and created error-mapper.ts",
        },
        description: "Expected files were modified",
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
    id: "medium-ts-api:multi-file-error-refactor:opaque",
    repoId: "medium-ts-api",
    category: "refactor",
    difficulty: "hard",
    promptStyle: "opaque",
    prompt: `The error handling in this project is scattered across multiple files with duplicated logic. Refactor it to be centralized and consistent. All tests must pass.`,
    evaluators: [
      {
        type: "diff-check",
        params: {
          expectedModified: ["src/client.ts"],
          description: "Agent modified client.ts",
        },
        description: "Expected files were modified",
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

  // ── medium-ts-api:add-request-batching ──
  {
    id: "medium-ts-api:add-request-batching",
    repoId: "medium-ts-api",
    category: "add-feature",
    difficulty: "hard",
    promptStyle: "detailed",
    prompt: `Add request batching support to the API client.

Requirements:
- Add a \`batch()\` method to ApiClient that accepts an array of request configs
- Requests in a batch should be executed concurrently with a configurable concurrency limit (default: 5)
- Each request in the batch should respect the existing rate limiter and retry logic
- Return results in order, with each result being either a success value or an error
- Use a \`BatchResult<T>\` type: \`{ status: "fulfilled"; value: T } | { status: "rejected"; error: Error }\`
- Add the BatchResult type to types.ts
- Write comprehensive tests
- All existing tests must still pass`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/client.ts",
          pattern: "batch|Batch",
          shouldMatch: true,
          description: "Client has batch method",
        },
        description: "Client has batch method",
      },
      {
        type: "content-match",
        params: {
          path: "src/types.ts",
          pattern: "BatchResult",
          shouldMatch: true,
          description: "BatchResult type exists",
        },
        description: "BatchResult type is defined",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 33 },
        description: "At least 3 new tests written for batching (30 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "medium-ts-api:add-request-batching:opaque",
    repoId: "medium-ts-api",
    category: "add-feature",
    difficulty: "hard",
    promptStyle: "opaque",
    prompt: `The API client needs support for executing multiple requests efficiently. Add batching with concurrency control, proper error handling per-request, and tests. All existing tests must pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/client.ts",
          pattern: "batch|Batch",
          shouldMatch: true,
          description: "Client has batch method",
        },
        description: "Client has batch method",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 33 },
        description: "At least 3 new tests written for batching (30 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

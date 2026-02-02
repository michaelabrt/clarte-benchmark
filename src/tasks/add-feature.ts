import type { TaskDefinition } from "../types.js";

export const ADD_FEATURE_TASKS: TaskDefinition[] = [
  // ── medium-ts-api:add-pagination ──
  {
    id: "medium-ts-api:add-pagination",
    repoId: "medium-ts-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Add cursor-based pagination to the users resource.

Requirements:
- Add a \`listUsers(options?: { cursor?: string; limit?: number })\` method to the users resource
- The cursor should be a base64-encoded user ID
- Default limit should be 20, max 100
- Return type should include: \`{ data: User[]; nextCursor: string | null; hasMore: boolean }\`
- Add input validation for limit (must be 1-100)
- Write tests for the new functionality
- All existing tests must still pass`,
    evaluators: [
      // Structural: agent modified the users resource file
      {
        type: "diff-check",
        params: {
          expectedModified: ["src/resources/users.ts"],
          description: "Users resource was modified for pagination",
        },
        description: "Users resource was modified for pagination",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 33 },
        description: "At least 3 new tests written for pagination (30 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "medium-ts-api:add-pagination:opaque",
    repoId: "medium-ts-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `The users resource needs pagination support. Add it with cursor-based pagination, write tests, and make sure everything still works.`,
    evaluators: [
      // Structural: agent modified the users resource file
      {
        type: "diff-check",
        params: {
          expectedModified: ["src/resources/users.ts"],
          description: "Users resource was modified for pagination",
        },
        description: "Users resource was modified for pagination",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 33 },
        description: "At least 3 new tests written for pagination (30 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── medium-ts-api:add-request-timeout ──
  {
    id: "medium-ts-api:add-request-timeout",
    repoId: "medium-ts-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Add configurable request timeout support to the API client.

Requirements:
- Add a \`timeout\` option to \`ClientConfig\` (in milliseconds, default: 30000)
- Add per-request timeout override via \`request()\` options
- When a request times out, throw a new \`TimeoutError\` (extend ApiRequestError)
- The timeout should abort the underlying request
- Add the TimeoutError to the errors module
- Write tests verifying timeout behavior
- All existing tests must still pass`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/client.ts",
          pattern: "timeout|Timeout",
          shouldMatch: true,
          description: "Client has timeout support",
        },
        description: "Client has timeout support",
      },
      {
        type: "content-match",
        params: {
          path: "src/errors.ts",
          pattern: "TimeoutError",
          shouldMatch: true,
          description: "TimeoutError class exists",
        },
        description: "TimeoutError class exists",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 33 },
        description: "At least 3 new tests written for timeout (30 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "medium-ts-api:add-request-timeout:opaque",
    repoId: "medium-ts-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `The API client doesn't handle request timeouts. Add timeout support with a proper error type and tests. Make sure all existing tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/client.ts",
          pattern: "timeout|Timeout",
          shouldMatch: true,
          description: "Client has timeout support",
        },
        description: "Client has timeout support",
      },
      {
        type: "content-match",
        params: {
          path: "src/errors.ts",
          pattern: "TimeoutError",
          shouldMatch: true,
          description: "TimeoutError class exists",
        },
        description: "TimeoutError class exists",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 33 },
        description: "At least 3 new tests written for timeout (30 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

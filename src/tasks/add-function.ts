import type { TaskDefinition } from "../types.js";

export const ADD_FUNCTION_TASKS: TaskDefinition[] = [
  // ── tiny-ts-app:add-clamp ──
  {
    id: "tiny-ts-app:add-clamp",
    repoId: "tiny-ts-app",
    category: "add-function",
    difficulty: "easy",
    promptStyle: "detailed",
    prompt: `Add a clamp(value, min, max) utility function to this project.

The function should:
- Take three numbers: value, min, max
- Return the value constrained to the [min, max] range
- Follow the existing code patterns and style in utils.ts

Also:
- Export it from the main index.ts barrel file
- Write tests for it following the existing test patterns in __tests__/utils.test.ts

Make sure all existing tests still pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/utils.ts",
          pattern: "function clamp",
          shouldMatch: true,
          description: "clamp function exists in utils.ts",
        },
        description: "clamp function exists in utils.ts",
      },
      {
        type: "content-match",
        params: {
          path: "src/index.ts",
          pattern: "clamp",
          shouldMatch: true,
          description: "clamp is exported from index.ts",
        },
        description: "clamp is exported from index.ts",
      },
      {
        type: "content-match",
        params: {
          path: "src/__tests__/utils.test.ts",
          pattern: "clamp",
          shouldMatch: true,
          description: "Tests exist for clamp function",
        },
        description: "Tests exist for clamp function",
      },
      {
        type: "function-behavior",
        params: {
          module: "src/utils.js",
          function: "clamp",
          args: [15, 0, 10],
          expected: 10,
          description: "clamp(15, 0, 10) returns 10",
        },
        description: "clamp(15, 0, 10) returns 10 (upper bound)",
      },
      {
        type: "function-behavior",
        params: {
          module: "src/utils.js",
          function: "clamp",
          args: [-5, 0, 10],
          expected: 0,
          description: "clamp(-5, 0, 10) returns 0",
        },
        description: "clamp(-5, 0, 10) returns 0 (lower bound)",
      },
      {
        type: "function-behavior",
        params: {
          module: "src/utils.js",
          function: "clamp",
          args: [5, 0, 10],
          expected: 5,
          description: "clamp(5, 0, 10) returns 5",
        },
        description: "clamp(5, 0, 10) returns 5 (within range)",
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
    id: "tiny-ts-app:add-clamp:opaque",
    repoId: "tiny-ts-app",
    category: "add-function",
    difficulty: "easy",
    promptStyle: "opaque",
    prompt: `Add a utility function that constrains a number to a given range. Export it, write tests for it, and make sure all existing tests still pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/utils.ts",
          pattern: "function clamp",
          shouldMatch: true,
          description: "clamp function exists in utils.ts",
        },
        description: "clamp function exists in utils.ts",
      },
      {
        type: "content-match",
        params: {
          path: "src/index.ts",
          pattern: "clamp",
          shouldMatch: true,
          description: "clamp is exported from index.ts",
        },
        description: "clamp is exported from index.ts",
      },
      {
        type: "content-match",
        params: {
          path: "src/__tests__/utils.test.ts",
          pattern: "clamp",
          shouldMatch: true,
          description: "Tests exist for clamp function",
        },
        description: "Tests exist for clamp function",
      },
      {
        type: "function-behavior",
        params: {
          module: "src/utils.js",
          function: "clamp",
          args: [15, 0, 10],
          expected: 10,
          description: "clamp(15, 0, 10) returns 10",
        },
        description: "clamp(15, 0, 10) returns 10 (upper bound)",
      },
      {
        type: "function-behavior",
        params: {
          module: "src/utils.js",
          function: "clamp",
          args: [-5, 0, 10],
          expected: 0,
          description: "clamp(-5, 0, 10) returns 0",
        },
        description: "clamp(-5, 0, 10) returns 0 (lower bound)",
      },
      {
        type: "function-behavior",
        params: {
          module: "src/utils.js",
          function: "clamp",
          args: [5, 0, 10],
          expected: 5,
          description: "clamp(5, 0, 10) returns 5",
        },
        description: "clamp(5, 0, 10) returns 5 (within range)",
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

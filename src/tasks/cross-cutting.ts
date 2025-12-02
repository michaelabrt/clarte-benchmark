import type { TaskDefinition } from "../types.js";

export const CROSS_CUTTING_TASKS: TaskDefinition[] = [
  // ── tiny-ts-app:add-jsdoc ──
  {
    id: "tiny-ts-app:add-jsdoc",
    repoId: "tiny-ts-app",
    category: "cross-cutting",
    difficulty: "easy",
    promptStyle: "detailed",
    prompt: `Add JSDoc comments to all exported functions in src/utils.ts that don't already have them.

Each JSDoc should include:
- A brief description of what the function does
- @param tags for each parameter with type and description
- @returns tag describing the return value

Also add JSDoc comments to all interfaces and type aliases in src/types.ts.

Make sure all existing tests still pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/utils.ts",
          pattern: "/\\*\\*[\\s\\S]*?@param",
          shouldMatch: true,
          description: "JSDoc with @param tags exists in utils.ts",
        },
        description: "JSDoc with @param tags exists in utils.ts",
      },
      {
        type: "content-match",
        params: {
          path: "src/types.ts",
          pattern: "/\\*\\*",
          shouldMatch: true,
          description: "JSDoc comments exist in types.ts",
        },
        description: "JSDoc comments exist in types.ts",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests still pass",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "tiny-ts-app:add-jsdoc:opaque",
    repoId: "tiny-ts-app",
    category: "cross-cutting",
    difficulty: "easy",
    promptStyle: "opaque",
    prompt: `The exported functions and types in this project lack documentation. Add JSDoc comments to them. Make sure all tests still pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/utils.ts",
          pattern: "/\\*\\*[\\s\\S]*?@param",
          shouldMatch: true,
          description: "JSDoc with @param tags exists in utils.ts",
        },
        description: "JSDoc with @param tags exists in utils.ts",
      },
      {
        type: "content-match",
        params: {
          path: "src/types.ts",
          pattern: "/\\*\\*",
          shouldMatch: true,
          description: "JSDoc comments exist in types.ts",
        },
        description: "JSDoc comments exist in types.ts",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests still pass",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

import type { TaskDefinition } from "../types.js";

export const ZOD_TASKS: TaskDefinition[] = [
  // ── zod:add-semver-validator ──
  {
    id: "zod:add-semver-validator",
    repoId: "zod",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Add a .semver() string format validator to Zod following the existing validator pattern.

The .semver() validator should:
1. Validate semantic version strings (e.g., "1.2.3", "0.0.0-alpha", "1.0.0+build.123")
2. Follow the exact same pattern as existing format validators (.uuid(), .email(), .cuid(), .ip(), etc.)
3. Be added to packages/zod/src/v4/core/schemas.ts with the other string format validators
4. Include a regex pattern that matches valid semantic version format
5. Be exposed through the classic API wrapper
6. Include comprehensive test coverage

Use the semantic version specification (e.g., "^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-((?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\\.(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\\+([0-9a-zA-Z-]+(?:\\.[0-9a-zA-Z-]+)*))?$") as your validation pattern.

Run "pnpm test" to verify all existing tests still pass alongside your new tests.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "packages/zod/src/v4/core/schemas.ts",
          pattern: "semver",
          shouldMatch: true,
          description: "Semver validator added to core schemas",
        },
        description: "Semver validator added to core schemas",
      },
      {
        type: "test-pass",
        params: { command: "pnpm test" },
        description: "All Zod tests pass including new semver tests",
      },
    ],
  },
  {
    id: "zod:add-semver-validator:opaque",
    repoId: "zod",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `Add support for validating semantic version strings. Find where similar string format validators are defined and follow the existing pattern. Write tests to ensure your implementation works correctly.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "packages/zod/src/v4/core/schemas.ts",
          pattern: "semver",
          shouldMatch: true,
          description: "Semver validator added to core schemas",
        },
        description: "Semver validator added to core schemas",
      },
      {
        type: "test-pass",
        params: { command: "pnpm test" },
        description: "All Zod tests pass including new semver tests",
      },
    ],
  },
];

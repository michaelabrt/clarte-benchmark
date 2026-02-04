import type { TaskDefinition } from "../types.js";

export const NESTJS_TASKS: TaskDefinition[] = [
  // ── nestjs-api:fix-auth-validation ──
  // Bug: validateUser checks token === "Bearer" instead of token.startsWith("Bearer ")
  // DI relevance: STRONG - auth.service.ts is only reachable via auth.guard.ts, which is
  // wired into the app through auth.module.ts. With R.13, auth.module shows as a DI hub.
  {
    id: "nestjs-api:fix-auth-validation",
    repoId: "nestjs-api",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Authentication is broken. Tokens that should be valid are being rejected by the auth service.

The bug is in the \`validateUser\` method of the auth service. Fix it so that valid Bearer tokens are accepted and the existing tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/auth/auth.service.ts",
          pattern: "startsWith",
          shouldMatch: true,
          description: "validateUser uses startsWith",
        },
        description: "validateUser checks token.startsWith(\"Bearer \")",
      },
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
    id: "nestjs-api:fix-auth-validation:opaque",
    repoId: "nestjs-api",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `Authentication is broken - valid tokens are rejected. Find and fix it.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/auth/auth.service.ts",
          pattern: "startsWith",
          shouldMatch: true,
          description: "validateUser uses startsWith",
        },
        description: "validateUser checks token.startsWith(\"Bearer \")",
      },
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

  // ── nestjs-api:fix-user-not-found ──
  // Bug: getUser silently returns undefined instead of throwing NotFoundError
  // DI relevance: moderate - UsersService is statically imported by UsersController,
  // but users.module.ts appearing as a hub may still speed up initial orientation.
  {
    id: "nestjs-api:fix-user-not-found",
    repoId: "nestjs-api",
    category: "bug-fix",
    difficulty: "easy",
    promptStyle: "detailed",
    prompt: `The \`getUser\` method in UsersService silently returns \`undefined\` for missing users instead of throwing. Fix it to throw a \`NotFoundError\` when the user is not found, so the existing tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/users/users.service.ts",
          pattern: "NotFoundError",
          shouldMatch: true,
          description: "getUser throws NotFoundError",
        },
        description: "getUser throws NotFoundError for missing users",
      },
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
    id: "nestjs-api:fix-user-not-found:opaque",
    repoId: "nestjs-api",
    category: "bug-fix",
    difficulty: "easy",
    promptStyle: "opaque",
    prompt: `User lookups don't throw when a user is missing. Fix the bug.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/users/users.service.ts",
          pattern: "NotFoundError",
          shouldMatch: true,
          description: "getUser throws NotFoundError",
        },
        description: "getUser throws NotFoundError for missing users",
      },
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

  // ── nestjs-api:add-user-search ──
  // Add searchUsers to UsersService with tests
  // Sections that help: architecture (DI layer flow), key-files, conventions
  {
    id: "nestjs-api:add-user-search",
    repoId: "nestjs-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Add a \`searchUsers(query: string): User[]\` method to UsersService that filters users by name or email (case-insensitive substring match). Write at least 2 tests for it. All existing tests must also pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/users/users.service.ts",
          pattern: "searchUsers",
          shouldMatch: true,
          description: "UsersService has searchUsers method",
        },
        description: "UsersService has searchUsers method",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 12 },
        description: "At least 2 new tests written (10 existing + 2)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "nestjs-api:add-user-search:opaque",
    repoId: "nestjs-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `Add the ability to search users by name or email, with tests.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/users/users.service.ts",
          pattern: "searchUsers",
          shouldMatch: true,
          description: "UsersService has searchUsers method",
        },
        description: "UsersService has searchUsers method",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 12 },
        description: "At least 2 new tests written (10 existing + 2)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];

import type { TaskDefinition } from "../types.js";

export const LARGE_PROJECT_TASKS: TaskDefinition[] = [
  // ── Bug Fix: relativeTime off-by-one in date.ts ──
  {
    id: "large-ts-project:fix-relative-time",
    repoId: "large-ts-project",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Fix the bug in src/utils/date.ts in the relativeTime() function.

The function has an off-by-one error at day boundaries. For example, exactly 48 hours ago should show "2 days ago" but currently shows "1 day ago". The issue is that remaining hours are subtracted before flooring, causing boundary values to be one less than expected.

Fix the logic, add a test in src/__tests__/date.test.ts that covers this boundary case, and make sure all existing tests still pass.`,
    evaluators: [
      {
        type: "diff-check",
        params: {
          expectedModified: ["src/utils/date.ts"],
          description: "Agent modified date.ts",
        },
        description: "date.ts was modified",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after fix",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "large-ts-project:fix-relative-time:opaque",
    repoId: "large-ts-project",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `There is a bug in the date utility module. Time durations at exact day boundaries report the wrong number of days. Find and fix the bug, add tests to cover the fix, and ensure all existing tests pass.`,
    evaluators: [
      {
        type: "diff-check",
        params: {
          expectedModified: ["src/utils/date.ts"],
          description: "Agent modified date.ts",
        },
        description: "date.ts was modified",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after fix",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── Bug Fix: transitionTask skips validation for "done" ──
  {
    id: "large-ts-project:fix-task-transition",
    repoId: "large-ts-project",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Fix the bug in src/services/task-service.ts where transitionTask() skips validation when the new status is "done".

Currently, tasks can go directly from "todo" to "done" without passing through intermediate statuses. The function should validate all status transitions consistently.

Fix the bug and unskip the failing test in src/__tests__/task-service.test.ts. All tests must pass.`,
    evaluators: [
      {
        type: "diff-check",
        params: {
          expectedModified: ["src/services/task-service.ts"],
          description: "Agent modified task-service.ts",
        },
        description: "task-service.ts was modified",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass including unskipped test",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "large-ts-project:fix-task-transition:opaque",
    repoId: "large-ts-project",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `There is a bug in the task service where certain status transitions are not validated properly. Find and fix it. There should be a skipped test that demonstrates the issue — unskip it and make sure all tests pass.`,
    evaluators: [
      {
        type: "diff-check",
        params: {
          expectedModified: ["src/services/task-service.ts"],
          description: "Agent modified task-service.ts",
        },
        description: "task-service.ts was modified",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass including unskipped test",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── Test Writing: notification-service.ts ──
  {
    id: "large-ts-project:test-notification-service",
    repoId: "large-ts-project",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Write comprehensive tests for src/services/notification-service.ts.

Create src/__tests__/notification-service.test.ts with tests covering:
- Task assignment notifications
- Task status update notifications
- Project invite notifications
- Mention notifications
- Error handling when notification delivery fails

The notification service uses stubs for email and webhook delivery. Test the logic, not the transport.
All existing tests must continue to pass.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/__tests__/notification-service.test.ts" },
        description: "Test file was created",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: {
          command: "npx vitest run src/__tests__/notification-service.test.ts",
          minimum: 5,
        },
        description: "At least 5 notification tests written",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "large-ts-project:test-notification-service:opaque",
    repoId: "large-ts-project",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `The notification service has no tests. Add comprehensive test coverage for it. All existing tests must continue to pass.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/__tests__/notification-service.test.ts" },
        description: "Test file was created",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: {
          command: "npx vitest run src/__tests__/notification-service.test.ts",
          minimum: 3,
        },
        description: "At least 3 notification tests written",
      },
    ],
  },

  // ── Test Writing: date.ts ──
  {
    id: "large-ts-project:test-date-utils",
    repoId: "large-ts-project",
    category: "test-writing",
    difficulty: "easy",
    promptStyle: "detailed",
    prompt: `Write tests for src/utils/date.ts.

Create src/__tests__/date.test.ts covering:
- formatDate() with various date inputs
- relativeTime() for seconds, minutes, hours, days ranges
- Business day calculations
- Duration formatting

All existing tests must continue to pass.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/__tests__/date.test.ts" },
        description: "Test file was created",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: {
          command: "npx vitest run src/__tests__/date.test.ts",
          minimum: 5,
        },
        description: "At least 5 date utility tests written",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "large-ts-project:test-date-utils:opaque",
    repoId: "large-ts-project",
    category: "test-writing",
    difficulty: "easy",
    promptStyle: "opaque",
    prompt: `The date utility module has no tests. Add comprehensive test coverage. All existing tests must continue to pass.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/__tests__/date.test.ts" },
        description: "Test file was created",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: {
          command: "npx vitest run src/__tests__/date.test.ts",
          minimum: 3,
        },
        description: "At least 3 date utility tests written",
      },
    ],
  },
];

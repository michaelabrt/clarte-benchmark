import type { TaskDefinition } from "../types.js";

export const PICOCOLORS_TASKS: TaskDefinition[] = [
  // ── picocolors:orientation ──
  {
    id: "picocolors:orientation",
    repoId: "picocolors",
    category: "orientation",
    difficulty: "easy",
    promptStyle: "detailed",
    prompt: `Explore this codebase and answer the following questions:

1. How does color support detection work? What environment variables and conditions are checked?
2. How does the formatter handle nested color sequences (e.g., bold text inside colored text)?
3. What is the purpose of the replaceClose function?
4. What is the difference between the main module and the browser variant?
5. How does the createColors factory function work?

Write your answers to ANSWERS.md in the project root.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "ANSWERS.md" },
        description: "ANSWERS.md was created",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "NO_COLOR|FORCE_COLOR",
          shouldMatch: true,
          description: "Identifies color detection environment variables",
        },
        description: "Identifies color detection environment variables",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "replaceClose|replace.*close|nested",
          shouldMatch: true,
          description: "Explains nested color handling",
        },
        description: "Explains nested color handling",
      },
    ],
  },
  {
    id: "picocolors:orientation:opaque",
    repoId: "picocolors",
    category: "orientation",
    difficulty: "easy",
    promptStyle: "opaque",
    prompt: `Explore this codebase. Figure out what it does, how it works internally, and how it detects its environment. Write your findings to ANSWERS.md.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "ANSWERS.md" },
        description: "ANSWERS.md was created",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "NO_COLOR|FORCE_COLOR",
          shouldMatch: true,
          description: "Identifies color detection environment variables",
        },
        description: "Identifies color detection environment variables",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "replaceClose|replace.*close|nested",
          shouldMatch: true,
          description: "Explains nested color handling",
        },
        description: "Explains nested color handling",
      },
    ],
  },

  // ── picocolors:test-disabled-colors ──
  {
    id: "picocolors:test-disabled-colors",
    repoId: "picocolors",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `The createColors(false) code path (disabled colors) is only indirectly tested via the environment tests. Write direct tests that verify:

1. When colors are disabled, all formatters return the input converted to a string (identity behavior)
2. Non-string inputs (numbers, null, undefined, boolean) are handled correctly when disabled
3. Nested formatter calls when disabled still produce plain strings
4. The isColorSupported property is false when created with createColors(false)

Add your tests to a new file tests/disabled.test.js following the existing test patterns (using the custom test() helper function and Node's assert module). The tests should be runnable with "node tests/disabled.test.js".`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "tests/disabled.test.js" },
        description: "Test file was created",
      },
      {
        type: "content-match",
        params: {
          path: "tests/disabled.test.js",
          pattern: "createColors.*false|createColors\\(false\\)",
          shouldMatch: true,
          description: "Tests use createColors(false)",
        },
        description: "Tests use createColors(false)",
      },
      {
        type: "test-pass",
        params: { command: "node tests/disabled.test.js" },
        description: "Disabled color tests pass",
      },
    ],
  },
  {
    id: "picocolors:test-disabled-colors:opaque",
    repoId: "picocolors",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `There's an important code path that lacks direct test coverage. Find it and write thorough tests for it. Follow the existing test patterns in the project. Make sure your tests pass.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "tests/disabled.test.js" },
        description: "Test file was created",
      },
      {
        type: "content-match",
        params: {
          path: "tests/disabled.test.js",
          pattern: "createColors.*false|createColors\\(false\\)",
          shouldMatch: true,
          description: "Tests use createColors(false)",
        },
        description: "Tests use createColors(false)",
      },
      {
        type: "test-pass",
        params: { command: "node tests/disabled.test.js" },
        description: "Disabled color tests pass",
      },
    ],
  },

  // ── picocolors:test-tty-detection ──
  {
    id: "picocolors:test-tty-detection",
    repoId: "picocolors",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `The environment test suite (tests/environments.js) does not cover TTY-based color detection. The main module enables colors when stdout.isTTY is true and TERM is not "dumb".

Add test cases to a new file tests/tty.test.js that verify:

1. Colors are enabled when stdout.isTTY is true and TERM is not "dumb"
2. Colors are disabled when stdout.isTTY is false and no other enabling conditions are met
3. Colors are disabled when TERM is "dumb" even if isTTY is true (and no FORCE_COLOR/CI)
4. NO_COLOR takes precedence over TTY detection

Follow the pattern in tests/environments.js — use the vm module to create isolated execution contexts with controlled process objects. Make the tests runnable with "node tests/tty.test.js".`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "tests/tty.test.js" },
        description: "TTY test file was created",
      },
      {
        type: "content-match",
        params: {
          path: "tests/tty.test.js",
          pattern: "isTTY",
          shouldMatch: true,
          description: "Tests check isTTY behavior",
        },
        description: "Tests check isTTY behavior",
      },
      {
        type: "test-pass",
        params: { command: "node tests/tty.test.js" },
        description: "TTY detection tests pass",
      },
    ],
  },
  {
    id: "picocolors:test-tty-detection:opaque",
    repoId: "picocolors",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `The environment detection tests are incomplete. An important detection mechanism has no coverage. Find what's missing and write tests for it. Follow the existing test patterns and make sure they pass.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "tests/tty.test.js" },
        description: "TTY test file was created",
      },
      {
        type: "content-match",
        params: {
          path: "tests/tty.test.js",
          pattern: "isTTY",
          shouldMatch: true,
          description: "Tests check isTTY behavior",
        },
        description: "Tests check isTTY behavior",
      },
      {
        type: "test-pass",
        params: { command: "node tests/tty.test.js" },
        description: "TTY detection tests pass",
      },
    ],
  },
];

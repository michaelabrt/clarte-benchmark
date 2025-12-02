import type { TaskDefinition } from "../types.js";

export const ORIENTATION_TASKS: TaskDefinition[] = [
  // ── medium-ts-api:orientation ──
  {
    id: "medium-ts-api:orientation",
    repoId: "medium-ts-api",
    category: "orientation",
    difficulty: "easy",
    promptStyle: "detailed",
    prompt: `Explore this codebase and answer: 1) How is the API client structured? 2) What external dependencies are used? 3) How does error handling work? 4) What is the retry strategy? Write answers to ANSWERS.md.`,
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
          pattern: "zod|Zod",
          shouldMatch: true,
          description: "Identifies Zod as a dependency",
        },
        description: "Identifies Zod as a dependency",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "retry|backoff",
          shouldMatch: true,
          description: "Describes the retry strategy",
        },
        description: "Describes the retry strategy",
      },
    ],
  },
  {
    id: "medium-ts-api:orientation:opaque",
    repoId: "medium-ts-api",
    category: "orientation",
    difficulty: "easy",
    promptStyle: "opaque",
    prompt: `Explore this codebase. Figure out how it's structured, what it does, what libraries it uses, and how it handles failures. Write your findings to ANSWERS.md.`,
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
          pattern: "zod|Zod",
          shouldMatch: true,
          description: "Identifies Zod as a dependency",
        },
        description: "Identifies Zod as a dependency",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "retry|backoff",
          shouldMatch: true,
          description: "Describes the retry strategy",
        },
        description: "Describes the retry strategy",
      },
    ],
  },

  // ── tiny-ts-app:orientation ──
  {
    id: "tiny-ts-app:orientation",
    repoId: "tiny-ts-app",
    category: "orientation",
    difficulty: "easy",
    promptStyle: "detailed",
    prompt: `Explore this codebase and answer the following questions:

1. What testing framework does this project use?
2. Where are the test files located?
3. What are the main source files and what does each one do?
4. What is the project's module system (CommonJS or ESM)?

Write your answers to a file called ANSWERS.md in the project root.`,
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
          pattern: "vitest|Vitest",
          shouldMatch: true,
          description: "Identifies Vitest as the testing framework",
        },
        description: "Identifies Vitest as the testing framework",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "__tests__|tests",
          shouldMatch: true,
          description: "Identifies test file location",
        },
        description: "Identifies test file location",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "does not|doesn't.*vitest",
          shouldMatch: false,
          description: "Does not incorrectly deny Vitest usage",
        },
        description: "Does not incorrectly deny Vitest usage",
      },
    ],
  },
  {
    id: "tiny-ts-app:orientation:opaque",
    repoId: "tiny-ts-app",
    category: "orientation",
    difficulty: "easy",
    promptStyle: "opaque",
    prompt: `Explore this codebase. Figure out the project structure, tooling, and how things are organized. Write your findings to ANSWERS.md.`,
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
          pattern: "vitest|Vitest",
          shouldMatch: true,
          description: "Identifies Vitest as the testing framework",
        },
        description: "Identifies Vitest as the testing framework",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "__tests__|tests",
          shouldMatch: true,
          description: "Identifies test file location",
        },
        description: "Identifies test file location",
      },
      {
        type: "content-match",
        params: {
          path: "ANSWERS.md",
          pattern: "does not|doesn't.*vitest",
          shouldMatch: false,
          description: "Does not incorrectly deny Vitest usage",
        },
        description: "Does not incorrectly deny Vitest usage",
      },
    ],
  },
];

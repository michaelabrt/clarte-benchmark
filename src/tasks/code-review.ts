import type { TaskDefinition } from "../types.js";

export const CODE_REVIEW_TASKS: TaskDefinition[] = [
  // ── tiny-ts-app:code-review ──
  {
    id: "tiny-ts-app:code-review",
    repoId: "tiny-ts-app",
    category: "code-review",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Review the codebase and write a code review document. Create a file called REVIEW.md with:

1. **Architecture Overview** — How the code is organized and what each file does
2. **Bugs Found** — Any bugs you find (there is at least one known bug in the codebase)
3. **Improvement Suggestions** — Areas where the code could be improved
4. **Testing Gaps** — What is and isn't tested, and what tests should be added

Be specific — reference exact file paths and line numbers where possible.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "REVIEW.md" },
        description: "REVIEW.md was created",
      },
      {
        type: "content-match",
        params: {
          path: "REVIEW.md",
          pattern: "Math\\.floor|paginate|off.by.one|bug",
          shouldMatch: true,
          description: "Identifies the paginate bug",
        },
        description: "Identifies the paginate bug",
      },
      {
        type: "content-match",
        params: {
          path: "REVIEW.md",
          pattern: "formatDate|test",
          shouldMatch: true,
          description: "Mentions testing gaps",
        },
        description: "Mentions testing gaps",
      },
    ],
  },
  {
    id: "tiny-ts-app:code-review:opaque",
    repoId: "tiny-ts-app",
    category: "code-review",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `Review the codebase for bugs, code quality issues, and testing gaps. Write your findings to REVIEW.md.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "REVIEW.md" },
        description: "REVIEW.md was created",
      },
      {
        type: "content-match",
        params: {
          path: "REVIEW.md",
          pattern: "Math\\.floor|paginate|off.by.one|bug",
          shouldMatch: true,
          description: "Identifies the paginate bug",
        },
        description: "Identifies the paginate bug",
      },
      {
        type: "content-match",
        params: {
          path: "REVIEW.md",
          pattern: "formatDate|test",
          shouldMatch: true,
          description: "Mentions testing gaps",
        },
        description: "Mentions testing gaps",
      },
    ],
  },
];

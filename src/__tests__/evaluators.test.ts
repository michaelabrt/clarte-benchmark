import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { evaluate as fileExists } from "../evaluators/file-exists.js";
import { evaluate as contentMatch } from "../evaluators/content-match.js";
import { evaluate as globContentMatch } from "../evaluators/glob-content-match.js";
import { parseTestCount } from "../evaluators/test-count.js";
import { runEvaluators } from "../evaluators/index.js";

let workDir: string;

beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), "bench-eval-test-"));
  await mkdir(join(workDir, "src"), { recursive: true });
  await writeFile(join(workDir, "src", "app.ts"), 'import { useState } from "react";\n\nexport function App() {\n  return <div>Hello</div>;\n}\n');
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

describe("file-exists evaluator", () => {
  it("passes when file exists", async () => {
    const result = await fileExists(workDir, { path: "src/app.ts" });
    expect(result.passed).toBe(true);
  });

  it("fails when file does not exist", async () => {
    const result = await fileExists(workDir, { path: "src/missing.ts" });
    expect(result.passed).toBe(false);
  });

  it("passes when file should not exist and doesn't", async () => {
    const result = await fileExists(workDir, {
      path: "src/missing.ts",
      shouldExist: false,
    });
    expect(result.passed).toBe(true);
  });
});

describe("content-match evaluator", () => {
  it("passes when pattern matches", async () => {
    const result = await contentMatch(workDir, {
      path: "src/app.ts",
      pattern: "useState",
      shouldMatch: true,
    });
    expect(result.passed).toBe(true);
  });

  it("fails when pattern does not match", async () => {
    const result = await contentMatch(workDir, {
      path: "src/app.ts",
      pattern: "useEffect",
      shouldMatch: true,
    });
    expect(result.passed).toBe(false);
  });

  it("passes when pattern should not match and doesn't", async () => {
    const result = await contentMatch(workDir, {
      path: "src/app.ts",
      pattern: "useEffect",
      shouldMatch: false,
    });
    expect(result.passed).toBe(true);
  });

  it("fails for missing file", async () => {
    const result = await contentMatch(workDir, {
      path: "src/missing.ts",
      pattern: "anything",
      shouldMatch: true,
    });
    expect(result.passed).toBe(false);
  });
});

describe("glob-content-match evaluator", () => {
  beforeEach(async () => {
    await mkdir(join(workDir, "src", "types"), { recursive: true });
    await writeFile(join(workDir, "src", "types", "order.ts"), "export interface OrderHistoryEntry { id: string; }\n");
    await writeFile(join(workDir, "src", "types", "user.ts"), "export interface User { id: string; }\n");
  });

  it("passes when pattern found in any matching file", async () => {
    const result = await globContentMatch(workDir, {
      glob: "src/types/**/*.ts",
      pattern: "OrderHistoryEntry",
      shouldMatch: true,
    });
    expect(result.passed).toBe(true);
    expect(result.message).toContain("src/types/order.ts");
  });

  it("fails when pattern not found in any matching file", async () => {
    const result = await globContentMatch(workDir, {
      glob: "src/types/**/*.ts",
      pattern: "OrderStatusTransition",
      shouldMatch: true,
    });
    expect(result.passed).toBe(false);
    expect(result.message).toContain("not found");
  });

  it("passes when pattern should be absent and is", async () => {
    const result = await globContentMatch(workDir, {
      glob: "src/types/**/*.ts",
      pattern: "ForbiddenType",
      shouldMatch: false,
    });
    expect(result.passed).toBe(true);
  });

  it("fails when pattern should be absent but found", async () => {
    const result = await globContentMatch(workDir, {
      glob: "src/types/**/*.ts",
      pattern: "OrderHistoryEntry",
      shouldMatch: false,
    });
    expect(result.passed).toBe(false);
    expect(result.message).toContain("src/types/order.ts");
  });

  it("passes when pattern matches across multiple files", async () => {
    await writeFile(join(workDir, "src", "types", "extra.ts"), "export type OrderHistoryEntry = { note: string };\n");
    const result = await globContentMatch(workDir, {
      glob: "src/types/**/*.ts",
      pattern: "OrderHistoryEntry",
      shouldMatch: true,
    });
    expect(result.passed).toBe(true);
  });

  it("fails gracefully when glob matches no files", async () => {
    const result = await globContentMatch(workDir, {
      glob: "src/nonexistent/**/*.ts",
      pattern: "anything",
      shouldMatch: true,
    });
    expect(result.passed).toBe(false);
    expect(result.message).toContain("not found");
  });

  it("uses description param in criterion name", async () => {
    const result = await globContentMatch(workDir, {
      glob: "src/**/*.ts",
      pattern: "User",
      shouldMatch: true,
      description: "User type defined somewhere in src",
    });
    expect(result.name).toBe("User type defined somewhere in src");
  });
});

describe("test-count evaluator", () => {
  it("parses vitest output with passing tests", () => {
    expect(parseTestCount("Tests  12 passed")).toBe(12);
    expect(parseTestCount("Tests  3 passed | 1 failed")).toBe(3);
  });

  it("returns 0 when no test count found", () => {
    expect(parseTestCount("some random output")).toBe(0);
    expect(parseTestCount("")).toBe(0);
  });

  it("parses single-digit counts", () => {
    expect(parseTestCount("Tests  1 passed")).toBe(1);
  });
});

describe("runEvaluators", () => {
  it("combines multiple evaluator results", async () => {
    const result = await runEvaluators(workDir, [
      {
        type: "file-exists",
        params: { path: "src/app.ts" },
        description: "App file exists",
      },
      {
        type: "content-match",
        params: { path: "src/app.ts", pattern: "useState", shouldMatch: true },
        description: "Uses useState",
      },
    ]);

    expect(result.passed).toBe(true);
    expect(result.score).toBe(1);
    expect(result.criteria).toHaveLength(2);
  });

  it("fails if any evaluator fails", async () => {
    const result = await runEvaluators(workDir, [
      {
        type: "file-exists",
        params: { path: "src/app.ts" },
        description: "App file exists",
      },
      {
        type: "file-exists",
        params: { path: "src/missing.ts" },
        description: "Missing file exists",
      },
    ]);

    expect(result.passed).toBe(false);
    expect(result.score).toBe(0.5);
  });
});

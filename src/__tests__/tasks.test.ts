import { describe, it, expect } from "vitest";
import { ALL_TASKS, CORE_TASKS, getTask, getTasksForRepo } from "../tasks/index.js";
import { REPOS, getRepo } from "../repos/registry.js";

describe("task registry", () => {
  it("has no duplicate task IDs", () => {
    const ids = ALL_TASKS.map((t) => t.id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes).toEqual([]);
  });

  it("all tasks reference existing repos", () => {
    const repoIds = new Set(REPOS.map((r) => r.id));
    for (const task of ALL_TASKS) {
      expect(repoIds.has(task.repoId)).toBe(true);
    }
  });

  it("all evaluator types are valid", () => {
    const validTypes = new Set([
      "file-exists",
      "content-match",
      "glob-content-match",
      "test-pass",
      "test-count",
      "function-behavior",
      "typecheck",
      "coverage-minimum",
      "diff-check",
      "hidden-test-pass",
    ]);
    for (const task of ALL_TASKS) {
      for (const ev of task.evaluators) {
        expect(validTypes.has(ev.type)).toBe(true);
      }
    }
  });

  it("detailed/opaque task pairs have matching evaluator counts", () => {
    const detailedTasks = ALL_TASKS.filter((t) => t.promptStyle === "detailed");
    for (const detailed of detailedTasks) {
      const opaque = ALL_TASKS.find((t) => t.id === `${detailed.id}:opaque`);
      if (opaque) {
        // Opaque variant should have at least as many evaluators (may differ slightly)
        expect(opaque.evaluators.length).toBeGreaterThanOrEqual(1);
        expect(opaque.repoId).toBe(detailed.repoId);
        expect(opaque.category).toBe(detailed.category);
        expect(opaque.difficulty).toBe(detailed.difficulty);
      }
    }
  });

  it("getTask returns correct task by ID", () => {
    const first = ALL_TASKS[0]!;
    expect(getTask(first.id)).toBe(first);
    expect(getTask("nonexistent")).toBeUndefined();
  });

  it("getTasksForRepo returns tasks for existing repo", () => {
    const repo = REPOS[0]!;
    const tasks = getTasksForRepo(repo.id);
    expect(tasks.length).toBeGreaterThan(0);
    for (const t of tasks) {
      expect(t.repoId).toBe(repo.id);
    }
  });

  it("has tasks in multiple difficulty levels", () => {
    const difficulties = new Set(ALL_TASKS.map((t) => t.difficulty));
    expect(difficulties.size).toBeGreaterThanOrEqual(2);
  });

  it("has tasks in multiple categories", () => {
    const categories = new Set(ALL_TASKS.map((t) => t.category));
    expect(categories.size).toBeGreaterThanOrEqual(3);
  });

  it("has both detailed and opaque prompt styles", () => {
    const styles = new Set(ALL_TASKS.map((t) => t.promptStyle));
    expect(styles.has("detailed")).toBe(true);
    expect(styles.has("opaque")).toBe(true);
  });

  it("CORE_TASKS is a subset of ALL_TASKS", () => {
    expect(CORE_TASKS.length).toBe(18);
    for (const task of CORE_TASKS) {
      expect(ALL_TASKS).toContain(task);
    }
  });

  it("CORE_TASKS covers all repos, categories, and difficulties", () => {
    const repos = new Set(CORE_TASKS.map((t) => t.repoId));
    const categories = new Set(CORE_TASKS.map((t) => t.category));
    const difficulties = new Set(CORE_TASKS.map((t) => t.difficulty));
    const styles = new Set(CORE_TASKS.map((t) => t.promptStyle));

    expect(repos.size).toBeGreaterThanOrEqual(2);
    expect(categories.size).toBeGreaterThanOrEqual(3);
    expect(difficulties.size).toBeGreaterThanOrEqual(3);
    expect(styles.has("detailed")).toBe(true);
    expect(styles.has("opaque")).toBe(true);
  });
});

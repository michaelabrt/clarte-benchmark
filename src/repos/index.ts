import { mkdtemp, rm, readFile, cp } from "node:fs/promises";
import { execSync } from "node:child_process";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import type { RepoDefinition } from "../types.js";

const BENCHMARK_ROOT = resolve(import.meta.dirname, "../..");

export async function prepareWorkspace(repo: RepoDefinition): Promise<string> {
  const workDir = await mkdtemp(join(tmpdir(), `clarte-bench-${repo.id}-`));

  if (repo.fixturePath) {
    const src = resolve(BENCHMARK_ROOT, repo.fixturePath);
    await cp(src, workDir, { recursive: true });
  } else if (repo.gitUrl) {
    execSync(`git clone --depth=50 ${repo.gitUrl} .`, {
      cwd: workDir,
      timeout: 60_000,
      stdio: "pipe",
    });

    if (repo.pinnedCommit) {
      execSync(`git checkout ${repo.pinnedCommit}`, {
        cwd: workDir,
        timeout: 10_000,
        stdio: "pipe",
      });
    }
  }

  return workDir;
}

export async function runSetupCommand(
  workDir: string,
  command: string,
): Promise<void> {
  execSync(command, {
    cwd: workDir,
    timeout: 120_000,
    stdio: "pipe",
  });
}

export async function generateClarteContext(workDir: string): Promise<string> {
  execSync("clarte --force", {
    cwd: workDir,
    timeout: 120_000,
    stdio: "pipe",
  });

  // Read the generated CLAUDE.md
  const claudeMdPath = join(workDir, "CLAUDE.md");
  return readFile(claudeMdPath, "utf-8");
}

export async function cleanupWorkspace(workDir: string): Promise<void> {
  await rm(workDir, { recursive: true, force: true });
}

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

/**
 * Generate a placebo CLAUDE.md describing a completely unrelated project.
 * This tests whether agents blindly follow irrelevant context.
 */
export function generatePlaceboRandom(): string {
  return `# Project: DjangoShop

## Overview
DjangoShop is a Python/Django e-commerce platform using PostgreSQL, Celery for async tasks, and Redis for caching.

## Architecture
- \`shop/models.py\` — Product, Order, Cart models using Django ORM
- \`shop/views.py\` — Class-based views with LoginRequiredMixin
- \`shop/serializers.py\` — DRF serializers for the REST API
- \`shop/tasks.py\` — Celery tasks for email notifications and inventory sync
- \`shop/tests/\` — pytest with factory_boy fixtures

## Conventions
- Use type hints (PEP 484) on all function signatures
- Run \`python manage.py test\` to execute the test suite
- Migrations are auto-generated with \`python manage.py makemigrations\`
- All views require authentication unless decorated with @public
- Environment variables loaded via python-decouple

## Dependencies
- Django 5.0, djangorestframework, celery, redis, psycopg2-binary, factory-boy
`;
}

/**
 * Generate a minimal placebo CLAUDE.md with almost no useful information.
 * This tests the baseline value of having *any* context file.
 */
export function generatePlaceboMinimal(language: string, testFramework: string): string {
  return `# Project\n\nA ${language} project. Tests use ${testFramework}.\n`;
}

export async function cleanupWorkspace(workDir: string): Promise<void> {
  await rm(workDir, { recursive: true, force: true });
}

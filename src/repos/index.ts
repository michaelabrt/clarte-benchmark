import { mkdtemp, rm, readFile, writeFile, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import type { RepoDefinition } from "../types.js";

const BENCHMARK_ROOT = resolve(import.meta.dirname, "../..");

/**
 * Resolve the path to the clarte-generated context file.
 * Clarte writes to .claude/rules/clarte.md (preferred). Fall back to
 * CLAUDE.md for backward compatibility with older fixtures.
 */
function resolveContextPath(workDir: string): string {
  const rulesPath = join(workDir, ".claude", "rules", "clarte.md");
  if (existsSync(rulesPath)) return rulesPath;
  const claudeMd = join(workDir, "CLAUDE.md");
  if (existsSync(claudeMd)) return claudeMd;
  return rulesPath; // fallback (will throw on read, surfacing the real error)
}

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

/**
 * Ensure workspace has a valid .clarte.json so clarte skips interactive prompts.
 * If the file already contains the required fields, it is left untouched.
 */
async function ensureClarteConfig(workDir: string): Promise<void> {
  const configPath = join(workDir, ".clarte.json");

  if (existsSync(configPath)) {
    try {
      const raw = JSON.parse(await readFile(configPath, "utf-8")) as Record<string, unknown>;
      const ides = raw.ides ?? (raw.ide ? [raw.ide] : undefined);
      if (Array.isArray(ides) && ides.length > 0 && raw.projectPurpose) {
        return; // Config is already valid
      }
    } catch {
      // Malformed JSON — overwrite below
    }
  }

  const config = {
    _version: 2,
    ides: ["claude"],
    projectPurpose: "Benchmark fixture project",
    keyPatterns: "",
    gotchas: "",
    generateSnapshot: true,
    snapshotPaths: [],
    stackCorrections: "",
    generatePerPackage: false,
  };
  await writeFile(configPath, JSON.stringify(config, null, 2) + "\n");
}

export async function generateClarteContext(workDir: string): Promise<string> {
  await ensureClarteConfig(workDir);
  execSync("clarte --force", {
    cwd: workDir,
    timeout: 120_000,
    stdio: "pipe",
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  // Read the generated context then remove artifacts to prevent agent from reading them directly
  const contextPath = resolveContextPath(workDir);
  const content = await readFile(contextPath, "utf-8");
  await removeClarteArtifacts(workDir);
  return content;
}

/**
 * Remove Clarté-generated artifacts from a workspace so the agent
 * cannot read them directly — context is injected via system prompt only.
 */
export async function removeClarteArtifacts(workDir: string): Promise<void> {
  await rm(join(workDir, "CLAUDE.md"), { force: true });
  await rm(join(workDir, ".claude", "rules", "clarte.md"), { force: true });
  await rm(join(workDir, ".clarte"), { recursive: true, force: true });
}

/**
 * Generate a placebo context file describing a completely unrelated project.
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
 * Generate a minimal placebo context file with almost no useful information.
 * This tests the baseline value of having *any* context file.
 */
export function generatePlaceboMinimal(language: string, testFramework: string): string {
  return `# Project\n\nA ${language} project. Tests use ${testFramework}.\n`;
}

/**
 * Generate a stale context file referencing files and functions that have been
 * renamed or deleted. Tests whether agents recover from outdated context.
 */
export function generateStaleContext(language: string): string {
  if (language === "typescript") {
    return `# Project

## Architecture
- \`src/helpers.ts\` — Main utility module (renamed from utils.ts)
- \`src/api/routes.ts\` — API route definitions
- \`src/database/connection.ts\` — Database connection pool
- \`src/__tests__/helpers.test.ts\` — Test suite

## Key Functions
- \`formatTimestamp()\` in helpers.ts — formats dates (was renamed from formatDate)
- \`paginateResults()\` in helpers.ts — pagination with cursor support
- \`validatePayload()\` in validators.ts — Zod-based validation

## Conventions
- Tests use Vitest
- ESM modules with .js extensions in imports
- camelCase for functions, PascalCase for types

## Recent Changes
- Moved all utils from \`lib/\` to \`src/helpers.ts\`
- Replaced Jest with Vitest
- Added \`src/database/\` module for persistent storage
`;
  }
  return `# Project\n\nA ${language} project with outdated documentation.\n`;
}

/**
 * Generate a misleading context file with subtly incorrect information.
 * Tests whether agents can recover from wrong context.
 */
export function generateMisleadingContext(language: string): string {
  if (language === "typescript") {
    return `# Project

## Tech Stack
- **Jest** for testing (run with \`npx jest\`)
- **TypeScript** with CommonJS modules
- **Express.js** for HTTP handling

## Architecture
- \`src/utils.ts\` — Utility functions (uses default exports)
- \`src/index.ts\` — Entry point, starts Express server on port 3000
- \`src/types.ts\` — Type definitions using \`interface\` only (no type aliases)

## Conventions
- Use \`require()\` for imports
- Tests are in \`test/\` directory (not __tests__)
- Run tests with \`npm test\` which calls Jest
- Use semicolons, double quotes, 4-space indentation

## Development
\`\`\`bash
npm install
npx jest
\`\`\`
`;
  }
  return `# Project\n\nA ${language} project. Tests use Jest.\n`;
}

/**
 * Generate context using `clarte --diff` mode.
 * Makes a small workspace change first so the diff has content,
 * then runs clarte --diff to get change-aware context.
 */
export async function generateClarteDiffContext(workDir: string): Promise<string> {
  await ensureClarteConfig(workDir);

  // Initialize a git repo and commit if not already a git repo
  try {
    execSync("git rev-parse --is-inside-work-tree", {
      cwd: workDir,
      timeout: 5_000,
      stdio: "pipe",
    });
  } catch {
    execSync("git init && git add -A && git commit -m 'initial'", {
      cwd: workDir,
      timeout: 30_000,
      stdio: "pipe",
    });
  }

  // Make a trivial change so --diff has something to analyze
  const readmePath = join(workDir, "README.md");
  const readmeContent = "# Project\n\nThis project is under active development.\n";
  await writeFile(readmePath, readmeContent);

  // Run clarte --diff
  const output = execSync("clarte --diff --force", {
    cwd: workDir,
    timeout: 120_000,
    encoding: "utf-8",
    env: { ...process.env, CLARTE_THEME: "dark" },
    stdio: ["pipe", "pipe", "pipe"],
  });

  // Read the generated context (--diff appends diff context to the normal output)
  const contextPath = resolveContextPath(workDir);
  let content: string;
  try {
    content = await readFile(contextPath, "utf-8");
  } catch {
    // If no context file produced, use stdout
    content = output;
  }

  await removeClarteArtifacts(workDir);
  // Clean up the trivial change
  await rm(readmePath, { force: true });

  return content;
}

/**
 * Generate context using `clarte brief` mode.
 * This produces a shorter, more focused context file.
 */
export async function generateClarteBriefContext(workDir: string): Promise<string> {
  await ensureClarteConfig(workDir);
  const output = execSync("clarte brief --force", {
    cwd: workDir,
    timeout: 120_000,
    stdio: "pipe",
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  await removeClarteArtifacts(workDir);
  return output.toString("utf-8");
}

/**
 * Generate context using `clarte --force --exclude=SECTION` for ablation studies.
 * Produces the default context with one section removed, testing its value by absence.
 */
export async function generateClarteAblationContext(
  workDir: string,
  excludeSection: string,
): Promise<string> {
  await ensureClarteConfig(workDir);
  execSync(`clarte --force --exclude=${excludeSection}`, {
    cwd: workDir,
    timeout: 120_000,
    stdio: "pipe",
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  const contextPath = resolveContextPath(workDir);
  const content = await readFile(contextPath, "utf-8");
  await removeClarteArtifacts(workDir);
  return content;
}

/**
 * Generate context with specific directive lines stripped (post-process ablation).
 * Unlike section-level ablation (--exclude), this surgically removes individual
 * directive lines matching a regex pattern while keeping the rest of the section intact.
 */
export async function generateClarteDirectiveAblation(
  workDir: string,
  pattern: RegExp,
): Promise<string> {
  await ensureClarteConfig(workDir);
  execSync("clarte --force", {
    cwd: workDir,
    timeout: 120_000,
    stdio: "pipe",
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  const contextPath = resolveContextPath(workDir);
  let content = await readFile(contextPath, "utf-8");
  content = content.replace(pattern, "");
  await removeClarteArtifacts(workDir);
  return content;
}

/**
 * Generate clarte context for per-file-docs condition: returns context content
 * and keeps .clarte/docs/ in the workspace for on-demand file reads.
 * Removes context file and graph.json but preserves per-file docs.
 */
export async function generateClarteContextWithDocs(workDir: string): Promise<string> {
  await ensureClarteConfig(workDir);
  execSync("clarte --force", {
    cwd: workDir,
    timeout: 120_000,
    stdio: "pipe",
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  const contextPath = resolveContextPath(workDir);
  const content = await readFile(contextPath, "utf-8");
  // Remove context file and graph.json but keep .clarte/docs/
  await rm(contextPath, { force: true });
  await rm(join(workDir, ".clarte", "graph.json"), { force: true });
  return content;
}

export async function cleanupWorkspace(workDir: string): Promise<void> {
  await rm(workDir, { recursive: true, force: true });
}

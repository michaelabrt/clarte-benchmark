import { mkdtemp, mkdir, rm, readFile, writeFile, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import type { RepoDefinition } from "../types.js";

const execAsync = promisify(exec);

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
    await execAsync(`git clone --depth=50 ${repo.gitUrl} .`, {
      cwd: workDir,
      timeout: 60_000,
    });

    if (repo.pinnedCommit) {
      await execAsync(`git checkout ${repo.pinnedCommit}`, {
        cwd: workDir,
        timeout: 10_000,
      });
    }
  }

  return workDir;
}

export async function runSetupCommand(
  workDir: string,
  command: string,
): Promise<void> {
  await execAsync(command, {
    cwd: workDir,
    timeout: 120_000,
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
  await ensureSyntheticGitHistory(workDir);
  await ensureClarteConfig(workDir);
  await execAsync("clarte --yes", {
    cwd: workDir,
    timeout: 120_000,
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
    await execAsync("git rev-parse --is-inside-work-tree", {
      cwd: workDir,
      timeout: 5_000,
    });
  } catch {
    await execAsync("git init && git add -A && git commit -m 'initial'", {
      cwd: workDir,
      timeout: 30_000,
    });
  }

  // Make a trivial change so --diff has something to analyze
  const readmePath = join(workDir, "README.md");
  const readmeContent = "# Project\n\nThis project is under active development.\n";
  await writeFile(readmePath, readmeContent);

  // Run clarte --diff
  const { stdout: output } = await execAsync("clarte --diff --yes", {
    cwd: workDir,
    timeout: 120_000,
    env: { ...process.env, CLARTE_THEME: "dark" },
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
  const { stdout } = await execAsync("clarte brief --yes", {
    cwd: workDir,
    timeout: 120_000,
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  await removeClarteArtifacts(workDir);
  return stdout;
}

/**
 * Generate context using `clarte --yes --exclude=SECTION` for ablation studies.
 * Produces the default context with one section removed, testing its value by absence.
 */
export async function generateClarteAblationContext(
  workDir: string,
  excludeSection: string,
): Promise<string> {
  await ensureClarteConfig(workDir);
  await execAsync(`clarte --yes --exclude=${excludeSection}`, {
    cwd: workDir,
    timeout: 120_000,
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
  await execAsync("clarte --yes", {
    cwd: workDir,
    timeout: 120_000,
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
  await execAsync("clarte --yes", {
    cwd: workDir,
    timeout: 120_000,
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  const contextPath = resolveContextPath(workDir);
  const content = await readFile(contextPath, "utf-8");
  // Remove context file and graph.json but keep .clarte/docs/
  await rm(contextPath, { force: true });
  await rm(join(workDir, ".clarte", "graph.json"), { force: true });
  return content;
}

/**
 * Ensure the workspace has git history for clarte's git analysis.
 * Skips if already a git repo (e.g. zod cloned from GitHub).
 * For fixtures without history, creates synthetic commits with
 * realistic co-change patterns to populate change coupling data.
 */
async function ensureSyntheticGitHistory(workDir: string): Promise<void> {
  // Skip if already a git repo (real repos like zod)
  try {
    await execAsync("git rev-parse --is-inside-work-tree", {
      cwd: workDir,
      timeout: 5_000,
    });
    return;
  } catch {
    // Not a git repo, create synthetic history
  }
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: "bench",
    GIT_AUTHOR_EMAIL: "bench@test",
    GIT_COMMITTER_NAME: "bench",
    GIT_COMMITTER_EMAIL: "bench@test",
  };
  const git = (cmd: string) =>
    execAsync(cmd, { cwd: workDir, timeout: 10_000, env: gitEnv });

  await git("git init");
  await git("git add -A");
  await git('git commit -m "initial"');

  // Co-change groups: files that realistically change together.
  // Each group is committed 4 times to ensure co-change count >= 3
  // (initial commit doesn't count since all files appear in it).
  const groups = [
    { msg: "feat: update user types and service", files: ["src/services/user-service.ts", "src/types/user.ts", "src/__tests__/user-service.test.ts"] },
    { msg: "feat: update order processing", files: ["src/services/order-service.ts", "src/types/order.ts", "src/services/payment-service.ts"] },
    { msg: "fix: cart calculations", files: ["src/services/cart-service.ts", "src/types/cart.ts", "src/__tests__/cart-service.test.ts"] },
    { msg: "feat: product catalog updates", files: ["src/services/product-service.ts", "src/types/product.ts", "src/__tests__/product-service.test.ts"] },
    { msg: "refactor: common types and validators", files: ["src/types/common.ts", "src/utils/validators.ts", "src/__tests__/validators.test.ts"] },
    { msg: "feat: review system", files: ["src/services/review-service.ts", "src/types/review.ts", "src/__tests__/review-service.test.ts"] },
    { msg: "feat: payment and notification flow", files: ["src/services/payment-service.ts", "src/types/payment.ts", "src/services/notification-service.ts"] },
    { msg: "fix: order tax calculation", files: ["src/services/order-service.ts", "src/__tests__/order-service.test.ts", "src/types/order.ts"] },
  ];

  // Repeat each group 4 times with slight variation in order
  for (let round = 0; round < 4; round++) {
    for (const group of groups) {
      // Append a comment line to each file to create a real diff
      for (const file of group.files) {
        const fullPath = join(workDir, file);
        try {
          const content = await readFile(fullPath, "utf-8");
          await writeFile(fullPath, content + `\n// round ${round}\n`);
        } catch {
          continue; // file may not exist
        }
      }
      await git("git add -A");
      await git(`git commit -m "${group.msg} (r${round})" --allow-empty`);
    }
  }
}

/**
 * Generate clarte context and keep .clarte/graph.json in the workspace
 * for MCP tool executors to read. Creates synthetic git history first
 * so the graph has populated change coupling data. Removes the context
 * file so the agent cannot read it directly.
 */
export async function generateClarteContextKeepGraph(workDir: string): Promise<string> {
  await ensureSyntheticGitHistory(workDir);
  await ensureClarteConfig(workDir);
  await execAsync("clarte --yes", {
    cwd: workDir,
    timeout: 120_000,
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  const contextPath = resolveContextPath(workDir);
  const content = await readFile(contextPath, "utf-8");
  // Remove context files but keep .clarte/graph.json for MCP tool executors
  await rm(join(workDir, "CLAUDE.md"), { force: true });
  await rm(contextPath, { force: true });
  return content;
}

/**
 * Generate context with hooks: full context in system prompt + context-map.json on disk.
 * The read tool wrapper will inject per-file graph data from the context map.
 */
export async function generateClarteContextWithHooks(workDir: string): Promise<string> {
  await ensureSyntheticGitHistory(workDir);
  await ensureClarteConfig(workDir);
  await execAsync("clarte --yes", {
    cwd: workDir,
    timeout: 120_000,
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  const contextPath = resolveContextPath(workDir);
  const content = await readFile(contextPath, "utf-8");

  // Build context map from graph.json for the read tool wrapper
  const graphPath = join(workDir, ".clarte", "graph.json");
  try {
    const graphJson = await readFile(graphPath, "utf-8");
    const graph = JSON.parse(graphJson);
    const map = buildContextMapFromGraph(graph);
    const hooksDir = join(workDir, ".clarte", "hooks");
    await mkdir(hooksDir, { recursive: true });
    await writeFile(join(hooksDir, "context-map.json"), JSON.stringify(map, null, 2));
  } catch {
    // No graph available; hooks condition degrades to with-context
  }

  // Remove context file artifacts but keep .clarte/ for hook data
  await rm(join(workDir, "CLAUDE.md"), { force: true });
  await rm(contextPath, { force: true });
  return content;
}

/**
 * Build a context map from a persisted graph. Lightweight inline version
 * that mirrors src/hooks/context-map.ts from clarte without requiring a build import.
 */
function buildContextMapFromGraph(graph: {
  files: Record<string, {
    role: string | null;
    betweenness: number;
    isChokepoint: boolean;
    separatesComponents: number;
    testFiles: string[];
  }>;
  edges: Array<{ from: string; to: string }>;
  changeCoupling: Array<{ fileA: string; fileB: string; confidence: number; coChangeCount: number }>;
}): Record<string, string> {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const result: Record<string, string> = {};

  // Build reverse adjacency for transitive test discovery
  const rev = new Map<string, string[]>();
  for (const e of graph.edges) {
    let arr = rev.get(e.to);
    if (!arr) { arr = []; rev.set(e.to, arr); }
    arr.push(e.from);
  }

  for (const [filePath, file] of Object.entries(graph.files)) {
    const hasBetweenness = file.betweenness > 0.1;
    const hasChokepoint = file.isChokepoint;

    const coChange = graph.changeCoupling
      .filter((c) => c.fileA === filePath || c.fileB === filePath)
      .map((c) => ({ file: c.fileA === filePath ? c.fileB : c.fileA, confidence: c.confidence }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
    const hasCoChange = coChange.length > 0;

    // Simple transitive test discovery (BFS up to depth 10)
    const directTests = new Set(file.testFiles);
    const integrationTests: string[] = [];
    const visited = new Set<string>([filePath]);
    const queue: Array<{ f: string; d: number }> = [];
    for (const imp of rev.get(filePath) ?? []) queue.push({ f: imp, d: 1 });
    while (queue.length > 0 && integrationTests.length < 5) {
      const { f, d } = queue.shift()!;
      if (visited.has(f) || d > 10) continue;
      visited.add(f);
      if (/\.(test|spec)\.[jt]sx?$/.test(f) && !directTests.has(f)) integrationTests.push(f);
      for (const next of rev.get(f) ?? []) if (!visited.has(next)) queue.push({ f: next, d: d + 1 });
    }
    const hasIntegrationTests = integrationTests.length > 0;

    if (!hasBetweenness && !hasChokepoint && !hasCoChange && !hasIntegrationTests) continue;

    const lines: string[] = [];
    lines.push(`role: ${file.role ?? "Leaf"} | betweenness: ${pct(file.betweenness)}`);
    if (hasChokepoint) lines.push(`chokepoint: separates ${file.separatesComponents} components`);
    if (hasCoChange) lines.push(`cochange: ${coChange.map((c) => `${c.file} (${pct(c.confidence)})`).join(" | ")}`);
    if (hasIntegrationTests) lines.push(`tests: ${integrationTests.join(" | ")}`);

    result[filePath] = lines.join("\n");
  }

  return result;
}

/** Delivery experiment flags matching clarte's ProjectConfig.delivery */
export interface DeliveryConfig {
  scopedRules?: boolean;
  enrichedHooks?: boolean;
  onDemandSkills?: boolean;
}

/**
 * Generate context with delivery experiments enabled.
 * Writes delivery flags to .clarte.json, runs clarte, then keeps
 * delivery artifacts on disk for the read wrapper and skill tool.
 */
export async function generateClarteContextWithDelivery(
  workDir: string,
  delivery: DeliveryConfig,
): Promise<string> {
  await ensureSyntheticGitHistory(workDir);
  await ensureClarteConfig(workDir);

  // Inject delivery flags into .clarte.json
  const configPath = join(workDir, ".clarte.json");
  const raw = JSON.parse(await readFile(configPath, "utf-8")) as Record<string, unknown>;
  raw.delivery = delivery;
  await writeFile(configPath, JSON.stringify(raw, null, 2) + "\n");

  await execAsync("clarte --yes", {
    cwd: workDir,
    timeout: 120_000,
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  const contextPath = resolveContextPath(workDir);
  const content = await readFile(contextPath, "utf-8");

  // Remove main context files (injected via system prompt)
  // but keep .claude/rules/clarte-*.md (scoped rules), .claude/skills/,
  // and .clarte/hooks/ for delivery mechanisms
  await rm(join(workDir, "CLAUDE.md"), { force: true });
  await rm(contextPath, { force: true });

  return content;
}

export async function cleanupWorkspace(workDir: string): Promise<void> {
  await rm(workDir, { recursive: true, force: true });
}

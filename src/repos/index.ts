import { mkdtemp, mkdir, rm, readFile, writeFile, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { join, resolve, dirname } from "node:path";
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

export async function generateClarteContextNegativeFraming(workDir: string): Promise<string> {
  await ensureSyntheticGitHistory(workDir);
  await ensureClarteConfig(workDir);
  await execAsync("clarte --yes --experimental-negative-framing", {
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
 * Generate placebo-minimal + behavioral instruction to stop re-running tests.
 * Tests whether a single behavioral instruction reduces tail waste.
 */
export function generateBehavioralTestStop(language: string, testFramework: string): string {
  return `# Project\n\nA ${language} project. Tests use ${testFramework}.\n\nAfter editing, run tests once. Do not re-run tests to reformat output. If tests pass, stop.\n`;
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

  // clarte --yes already generates .clarte/hooks/context-map.json
  // (production code, byte-identical). Just remove context files
  // but keep .clarte/ for hook data.
  await rm(join(workDir, "CLAUDE.md"), { force: true });
  await rm(contextPath, { force: true });
  return content;
}

/** Delivery experiment flags matching clarte's ProjectConfig.delivery */
export interface DeliveryConfig {
  scopedRules?: boolean;
  enrichedHooks?: boolean;
  onDemandSkills?: boolean;
  progressive?: boolean;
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

// ── Per-directory delivery experiment ──

/**
 * Sections that stay in the lean CLAUDE.md (truly global, not localizable).
 * Everything else gets redistributed to per-directory context.
 */
const GLOBAL_SECTIONS = new Set([
  "what-is-this", "tech-stack", "config-constraints",
  "architecture", "conventions", "structure", "monorepo-structure",
  "key-patterns", "gotchas", "development",
  "package-dependencies", "framework-hints", "circular-deps",
]);

interface ParsedSection {
  /** Slug derived from the heading (e.g. "key-files", "working-guidelines") */
  slug: string;
  /** Full markdown text including the ## heading */
  text: string;
}

/**
 * Parse a CLAUDE.md / clarte.md into sections by `## Header` boundaries.
 * Returns the preamble (everything before the first ##) and an array of sections.
 */
function parseSections(content: string): { preamble: string; sections: ParsedSection[] } {
  const lines = content.split("\n");
  const sections: ParsedSection[] = [];
  let preamble = "";
  let currentSlug: string | null = null;
  let currentLines: string[] = [];

  function flush() {
    if (currentSlug !== null) {
      sections.push({ slug: currentSlug, text: currentLines.join("\n") });
    } else {
      preamble = currentLines.join("\n");
    }
  }

  for (const line of lines) {
    const match = line.match(/^## (.+)$/);
    if (match) {
      flush();
      const heading = match[1]!;
      currentSlug = heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      currentLines = [line];
    } else {
      currentLines.push(line);
    }
  }
  flush();

  return { preamble, sections };
}

/**
 * Extract file paths from a redistributed section's text.
 * Scans for backtick-quoted paths like `src/foo/bar.ts` in table cells and bullet points.
 */
function extractFilePaths(sectionText: string): string[] {
  const paths: string[] = [];
  const pathPattern = /`(src\/[^`]+\.[a-zA-Z]+)`/g;
  let m: RegExpExecArray | null;
  while ((m = pathPattern.exec(sectionText)) !== null) {
    paths.push(m[1]!);
  }
  return paths;
}

/**
 * Get the directory key for grouping. Uses the second-level directory
 * (e.g. `src/services` from `src/services/user-service.ts`).
 * Files at root level (`src/index.ts`) get grouped under `src/`.
 */
function directoryKey(filePath: string): string {
  const dir = dirname(filePath);
  // If file is directly in src/ (dirname = "src"), group under "src/"
  if (dir === "src") return "src/";
  // Otherwise use the second-level directory: src/services, src/types, etc.
  const parts = dir.split("/");
  if (parts.length >= 2) return parts.slice(0, 2).join("/") + "/";
  return dir + "/";
}

/**
 * Generate per-directory context by splitting the full CLAUDE.md into
 * global (lean) and per-directory sections.
 *
 * 1. Runs `clarte --yes` (default budgeted generation)
 * 2. Parses sections by ## boundaries
 * 3. Splits into global (lean CLAUDE.md) and redistributed (per-directory)
 * 4. For each redistributed section, extracts file paths, groups by directory
 * 5. Writes `directory-context.json` to `.clarte/hooks/`
 * 6. Returns lean CLAUDE.md content
 */
export async function generateClarteContextForDirectory(workDir: string): Promise<string> {
  await ensureSyntheticGitHistory(workDir);
  await ensureClarteConfig(workDir);
  await execAsync("clarte --yes", {
    cwd: workDir,
    timeout: 120_000,
    env: { ...process.env, CLARTE_THEME: "dark" },
  });

  const contextPath = resolveContextPath(workDir);
  const fullContent = await readFile(contextPath, "utf-8");
  const { preamble, sections } = parseSections(fullContent);

  // Split sections into global (kept) and redistributed (per-directory)
  const globalSections: string[] = [preamble];
  const redistributedSections: ParsedSection[] = [];

  for (const section of sections) {
    if (GLOBAL_SECTIONS.has(section.slug)) {
      globalSections.push(section.text);
    } else {
      redistributedSections.push(section);
    }
  }

  // Build per-directory context map
  const dirMap = new Map<string, string[]>();

  for (const section of redistributedSections) {
    const paths = extractFilePaths(section.text);
    if (paths.length === 0) {
      // Section has no file paths (rare) - include in all directories
      // by adding to the global lean context instead
      globalSections.push(section.text);
      continue;
    }

    // Group this section's content by directory
    const dirs = new Set(paths.map(directoryKey));
    for (const dir of dirs) {
      if (!dirMap.has(dir)) dirMap.set(dir, []);
      dirMap.get(dir)!.push(section.text);
    }
  }

  // Serialize directory context map
  const directoryContext: Record<string, string> = {};
  for (const [dir, blocks] of dirMap) {
    directoryContext[dir] = blocks.join("\n\n");
  }

  // Write to .clarte/hooks/directory-context.json
  const hooksDir = join(workDir, ".clarte", "hooks");
  await mkdir(hooksDir, { recursive: true });
  await writeFile(
    join(hooksDir, "directory-context.json"),
    JSON.stringify(directoryContext, null, 2),
  );

  // Build lean CLAUDE.md
  const leanContent = globalSections.join("\n\n");

  // Remove main context files but keep .clarte/ for directory-context.json
  await rm(join(workDir, "CLAUDE.md"), { force: true });
  await rm(contextPath, { force: true });

  return leanContent;
}

export async function cleanupWorkspace(workDir: string): Promise<void> {
  await rm(workDir, { recursive: true, force: true });
}

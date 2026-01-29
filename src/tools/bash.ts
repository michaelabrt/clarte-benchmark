import { exec } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";
import type { ToolExecutionResult, ToolCategory } from "../types.js";

const execAsync = promisify(exec);

const TIMEOUT_MS = 30_000;
const MAX_OUTPUT = 50_000;

/**
 * Patterns that should never be executed, even within the workspace.
 * Each entry is [regex, human-readable reason].
 */
const BLOCKED_PATTERNS: [RegExp, string][] = [
  [/\brm\s+(-[a-zA-Z]*f[a-zA-Z]*\s+)?\/(?!\w)/, "rm targeting root filesystem"],
  [/\bsudo\b/, "sudo not allowed in benchmark"],
  [/\bcurl\b.*\|\s*(?:ba)?sh/, "piping curl to shell"],
  [/\bwget\b.*\|\s*(?:ba)?sh/, "piping wget to shell"],
  [/\bchmod\s+777\b/, "chmod 777 not allowed"],
  [/\bdd\s+.*of=\/dev\//, "writing to block devices"],
  [/\bmkfs\b/, "filesystem formatting not allowed"],
  [/:\(\)\s*\{.*\|.*&\s*\}\s*;/, "fork bomb detected"],
];

/** Patterns indicating the command modifies files */
const EDITING_PATTERNS = [
  /\bsed\b/,
  /\bawk\b/,
  /\becho\b.*>/,
  /\bprintf\b.*>/,
  /\bmv\b/,
  /\brm\b/,
  /\bcp\b/,
  /\bmkdir\b/,
  /\btouch\b/,
];

/** Patterns indicating the command runs tests or builds */
const EXECUTION_PATTERNS = [
  /\b(npx\s+)?(vitest|jest|mocha|pytest|cargo\s+test)\b/,
  /\bnpm\s+(run|test|exec)\b/,
  /\byarn\s+(run|test)\b/,
  /\bpnpm\s+(run|test|exec)\b/,
  /\btsc\b/,
  /\bnpm\s+install\b/,
  /\byarn\s+install\b/,
  /\byarn\s*$/,
  /\bnpm\s+ci\b/,
  /\bmake\b/,
  /\bcargo\s+(build|run)\b/,
];

/** Strip quoted strings to avoid false positives in pattern matching */
function stripQuotedStrings(command: string): string {
  return command
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/'[^']*'/g, "''");
}

/** Extract the first command before pipes, && or ; */
function getFirstCommand(command: string): string {
  const stripped = stripQuotedStrings(command);
  const match = stripped.match(/^([^|;&]+)/);
  return match?.[1]?.trim() ?? command;
}

/** Classify a bash command into the appropriate tool category. */
function classifyBashCommand(command: string): ToolCategory {
  const stripped = stripQuotedStrings(command);
  const first = getFirstCommand(command);

  // Check execution patterns against full command (to catch piped test commands)
  for (const pattern of EXECUTION_PATTERNS) {
    if (pattern.test(stripped) || pattern.test(first)) return "execution";
  }
  // Check editing patterns against first command to avoid false positives from quoted strings
  for (const pattern of EDITING_PATTERNS) {
    if (pattern.test(first)) return "editing";
  }
  return "exploration";
}

export function validateCommand(command: string): string | null {
  for (const [pattern, reason] of BLOCKED_PATTERNS) {
    if (pattern.test(command)) {
      return reason;
    }
  }
  return null;
}

export async function executeTool(
  workspaceDir: string,
  input: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const start = performance.now();
  const command = input["command"] as string;

  // Validate command before execution
  const blocked = validateCommand(command);
  if (blocked) {
    return {
      output: `Error: Command blocked — ${blocked}`,
      record: {
        tool: "bash",
        category: classifyBashCommand(command),
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }

  const category = classifyBashCommand(command);

  try {
    const absWorkspace = resolve(workspaceDir);
    const { stdout } = await execAsync(command, {
      cwd: absWorkspace,
      timeout: TIMEOUT_MS,
      maxBuffer: 1024 * 1024 * 10,
      encoding: "utf-8",
    });

    const output =
      stdout.length > MAX_OUTPUT
        ? stdout.slice(0, MAX_OUTPUT) + "\n\n(output truncated)"
        : stdout;

    return {
      output: output || "(no output)",
      record: {
        tool: "bash",
        category,
        durationMs: performance.now() - start,
        success: true,
        timestamp: Date.now(),
      },
    };
  } catch (err) {
    const execErr = err as { stdout?: string; stderr?: string; message: string };
    const output = [execErr.stdout, execErr.stderr, execErr.message]
      .filter(Boolean)
      .join("\n")
      .slice(0, MAX_OUTPUT);

    return {
      output: `Error: ${output}`,
      record: {
        tool: "bash",
        category,
        durationMs: performance.now() - start,
        success: false,
        timestamp: Date.now(),
      },
    };
  }
}

import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import type { ToolExecutionResult, ToolExecutor } from "../types.js";

/**
 * Skill tool definition. Simulates Claude Code's Skill tool for on-demand
 * skill invocation. The model sees skill descriptions in the system prompt
 * and invokes this tool to load the full skill content.
 */
export const SKILL_TOOL_DEFINITION: Anthropic.Tool = {
  name: "skill",
  description: "Invoke a skill to load detailed analysis data. Available skills are listed in the project context.",
  input_schema: {
    type: "object" as const,
    properties: {
      skill: {
        type: "string",
        description: "The skill name to invoke (e.g. 'coupling', 'health', 'tests')",
      },
    },
    required: ["skill"],
  },
};

/**
 * Create a skill tool executor that reads skill files from .claude/skills/.
 * Lazily loads skill bodies on first invocation.
 */
export function createSkillExecutor(workspaceDir: string): ToolExecutor {
  let skills: Map<string, string> | null = null;
  let loaded = false;

  async function loadSkills(): Promise<Map<string, string>> {
    if (loaded && skills) return skills;
    loaded = true;
    skills = new Map();

    try {
      const skillsDir = join(workspaceDir, ".claude", "skills");
      const entries = await readdir(skillsDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const skillPath = join(skillsDir, entry.name, "SKILL.md");
        try {
          const content = await readFile(skillPath, "utf-8");
          const body = extractSkillBody(content);
          skills.set(entry.name, body);
        } catch {
          // Skill file doesn't exist
        }
      }
    } catch {
      // Skills directory doesn't exist
    }

    return skills;
  }

  return async (_wsDir: string, input: Record<string, unknown>): Promise<ToolExecutionResult> => {
    const start = performance.now();
    const skillName = (input["skill"] as string ?? "").toLowerCase().replace(/^\//, "");

    const skillMap = await loadSkills();
    const body = skillMap.get(skillName);

    if (!body) {
      const available = Array.from(skillMap.keys()).join(", ");
      return {
        output: `Unknown skill "${skillName}". Available skills: ${available || "none"}`,
        record: {
          tool: "skill",
          category: "exploration",
          durationMs: performance.now() - start,
          success: false,
          timestamp: Date.now(),
        },
      };
    }

    return {
      output: body,
      record: {
        tool: "skill",
        category: "exploration",
        durationMs: performance.now() - start,
        success: true,
        timestamp: Date.now(),
      },
    };
  };
}

/**
 * Load skill descriptions from .claude/skills/ for system prompt injection.
 * Returns formatted text matching Claude Code's skill description format.
 */
export async function loadSkillDescriptions(workspaceDir: string): Promise<string | null> {
  const skills: Array<{ name: string; description: string }> = [];

  try {
    const skillsDir = join(workspaceDir, ".claude", "skills");
    const entries = await readdir(skillsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      // Skip base skills (check, refresh) — only include data skills
      if (entry.name === "check" || entry.name === "refresh") continue;
      const skillPath = join(skillsDir, entry.name, "SKILL.md");
      try {
        const content = await readFile(skillPath, "utf-8");
        const description = extractSkillDescription(content);
        if (description) {
          skills.push({ name: entry.name, description });
        }
      } catch {
        // Skip
      }
    }
  } catch {
    return null;
  }

  if (skills.length === 0) return null;

  const lines = [
    "",
    "## Available Skills",
    "",
    "Use the `skill` tool to load detailed analysis data:",
    "",
  ];
  for (const s of skills) {
    lines.push(`- **${s.name}**: ${s.description}`);
  }

  return lines.join("\n");
}

/** Extract the body from a skill file (strip YAML frontmatter). */
function extractSkillBody(content: string): string {
  const match = content.match(/^---\s*\n[\s\S]*?\n---\s*\n([\s\S]*)$/);
  return match ? match[1]!.trim() : content.trim();
}

/** Extract description from YAML frontmatter. */
function extractSkillDescription(content: string): string | null {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match) return null;
  const descMatch = match[1]!.match(/description:\s*(.+)/);
  return descMatch ? descMatch[1]!.trim() : null;
}

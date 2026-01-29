import type Anthropic from "@anthropic-ai/sdk";
import type { ToolName, ToolExecutor, BaseToolName } from "../types.js";
import { executeTool as readTool } from "./read.js";
import { executeTool as writeTool } from "./write.js";
import { executeTool as editTool } from "./edit.js";
import { executeTool as globTool } from "./glob.js";
import { executeTool as grepTool } from "./grep.js";
import { executeTool as bashTool } from "./bash.js";

export { MCP_TOOL_DEFINITIONS, MCP_TOOL_EXECUTORS } from "./mcp.js";

export const TOOL_EXECUTORS: Record<BaseToolName, ToolExecutor> = {
  read: readTool,
  write: writeTool,
  edit: editTool,
  glob: globTool,
  grep: grepTool,
  bash: bashTool,
};

export const TOOL_DEFINITIONS: Anthropic.Tool[] = [
  {
    name: "read",
    description:
      "Read a file from the workspace. Returns numbered lines (cat -n style). Supports optional offset and limit for large files.",
    input_schema: {
      type: "object" as const,
      properties: {
        file_path: {
          type: "string",
          description: "Relative path to the file within the workspace",
        },
        offset: {
          type: "number",
          description: "Line number to start reading from (0-based). Default: 0",
        },
        limit: {
          type: "number",
          description: "Maximum number of lines to read. Default: 2000",
        },
      },
      required: ["file_path"],
    },
  },
  {
    name: "write",
    description:
      "Write content to a file. Creates parent directories if needed. Overwrites existing files.",
    input_schema: {
      type: "object" as const,
      properties: {
        file_path: {
          type: "string",
          description: "Relative path to the file within the workspace",
        },
        content: {
          type: "string",
          description: "The full content to write to the file",
        },
      },
      required: ["file_path", "content"],
    },
  },
  {
    name: "edit",
    description:
      "Edit a file by replacing an exact string match. The old_string must appear exactly once in the file.",
    input_schema: {
      type: "object" as const,
      properties: {
        file_path: {
          type: "string",
          description: "Relative path to the file within the workspace",
        },
        old_string: {
          type: "string",
          description: "The exact string to find and replace (must be unique in the file)",
        },
        new_string: {
          type: "string",
          description: "The replacement string",
        },
      },
      required: ["file_path", "old_string", "new_string"],
    },
  },
  {
    name: "glob",
    description:
      "Find files matching a glob pattern. Returns sorted list of relative file paths. Ignores node_modules, .git, and dist.",
    input_schema: {
      type: "object" as const,
      properties: {
        pattern: {
          type: "string",
          description: 'Glob pattern to match files (e.g., "**/*.ts", "src/**/*.test.ts")',
        },
      },
      required: ["pattern"],
    },
  },
  {
    name: "grep",
    description:
      "Search file contents using a regex pattern. Returns file:line:content for each match. Case-insensitive.",
    input_schema: {
      type: "object" as const,
      properties: {
        pattern: {
          type: "string",
          description: "Regex pattern to search for",
        },
        glob: {
          type: "string",
          description: 'Glob pattern to filter files (default: "**/*")',
        },
      },
      required: ["pattern"],
    },
  },
  {
    name: "bash",
    description:
      "Execute a shell command in the workspace directory. Has a 30-second timeout. Use for running tests, installing dependencies, etc.",
    input_schema: {
      type: "object" as const,
      properties: {
        command: {
          type: "string",
          description: "The shell command to execute",
        },
      },
      required: ["command"],
    },
  },
];

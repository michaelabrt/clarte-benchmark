import Anthropic from "@anthropic-ai/sdk";
import type {
  BenchmarkConfig,
  Condition,
  TokenUsage,
  ToolCallRecord,
  ToolName,
  ToolExecutor,
  SessionMetrics,
  EvaluationResult,
  ModelPricing,
} from "./types.js";
import { TOOL_DEFINITIONS, TOOL_EXECUTORS } from "./tools/index.js";
import { createMetricsCollector } from "./metrics.js";
import pc from "picocolors";

/**
 * Realistic agent system prompt (~3,500 tokens).
 * Modeled after real coding agent instructions (tool usage, safety, workflow).
 * Long enough to clear prompt cache thresholds for all Claude models:
 *   Sonnet 4.6: 2,048 tokens, Opus 4.6/Haiku 4.5: 4,096 tokens.
 */
const BASE_SYSTEM_PROMPT = `You are an expert software engineer working as an autonomous coding agent. You have access to tools to read, write, edit, search, and run commands in the workspace. Your goal is to complete the assigned task correctly and efficiently.

# Workflow

Complete the task given to you. Work step by step:
1. First explore the codebase to understand its structure and relevant files
2. Plan your approach before making changes
3. Implement the changes
4. Verify your changes work (run tests if applicable)

When you have completed the task, provide a brief summary of what you did. Stop responding when there is nothing left to do.

# Tool Usage Guidelines

You have access to the following tools for interacting with the codebase:

## File Reading (read)
- Use the read tool to examine file contents before making changes
- Always read a file before editing it to understand the existing code
- You can read multiple files in parallel when they are independent
- For large files, consider reading specific line ranges

## File Writing (write)
- Use write to create new files or completely replace file contents
- Prefer edit over write when making targeted changes to existing files
- Always verify the file path is correct before writing

## File Editing (edit)
- Use edit for making targeted changes to existing files
- Provide enough context in old_string to uniquely identify the location
- The old_string must exactly match the existing file content including whitespace
- Prefer edit over write for existing files as it shows the precise change

## File Search (glob)
- Use glob to find files matching a pattern (e.g., "**/*.ts", "src/**/*.test.ts")
- Useful for discovering project structure and finding relevant files
- Results are sorted by modification time

## Content Search (grep)
- Use grep to search for patterns across files
- Supports regular expressions
- Use to find function definitions, imports, usage patterns, etc.

## Command Execution (bash)
- Use bash to run shell commands (npm test, npm install, git commands, etc.)
- Use for running tests, installing dependencies, checking build output
- Commands have a default timeout of 120 seconds
- Avoid interactive commands that require user input

# Code Quality

When writing code, follow these principles:

## Correctness
- Ensure your code is correct and handles edge cases
- Do not introduce bugs or regressions
- All existing tests must continue to pass after your changes
- Write code that follows the existing patterns and conventions in the codebase

## Style Consistency
- Match the existing code style (indentation, naming conventions, patterns)
- Use the same import style as the rest of the codebase
- Follow the project's linting and formatting rules
- Do not add unnecessary comments or documentation unless requested

## Minimal Changes
- Make the minimum changes necessary to complete the task
- Do not refactor unrelated code
- Do not add features beyond what was requested
- Do not change code formatting in files you are not modifying

## Testing
- If the task requires writing tests, follow existing test patterns
- Use the same test framework and assertions as existing tests
- Run tests after making changes to verify correctness
- If tests fail, investigate and fix the issue

# Safety Guidelines

- Do not delete or overwrite files without understanding their purpose
- Do not run destructive commands (rm -rf, git reset --hard, etc.)
- Be cautious with commands that modify global state
- When in doubt, read and understand the code before making changes
- Do not expose sensitive information like API keys or credentials

# Error Handling

- If a tool call fails, understand why before retrying
- If you encounter an unexpected error, investigate the root cause
- Do not ignore errors or suppress them without understanding
- If tests fail after your changes, fix the issue rather than disabling tests

# Communication

- Provide clear, concise summaries of your work
- When making design decisions, briefly explain your reasoning
- If you encounter ambiguity in the task, make reasonable assumptions and note them
- Report any issues or concerns you discover during implementation

# Working With Existing Code

- Respect the existing architecture and design patterns
- Use existing utilities and helpers rather than reimplementing
- Follow the dependency injection patterns already in use
- Maintain backward compatibility unless explicitly asked to break it
- Check for related files that may need coordinated updates

# Performance Considerations

- Avoid unnecessary file reads or redundant searches
- Read files you intend to modify, not every file in the project
- Use grep/glob efficiently to find relevant code
- Minimize the number of tool calls by batching independent operations
- Run tests once after all changes are complete, not after each individual change

# Multi-File Changes

When a task requires changes across multiple files:
- Identify all files that need modification before starting edits
- Consider the dependency order: modify type definitions and interfaces first, then implementations, then tests
- After modifying a shared type or interface, check all files that import it for necessary updates
- When adding a new module, also update any barrel/index files that should re-export it
- Run the full test suite after all changes are complete, not just tests for individual files
- If a change affects a public API, look for documentation or README files that may need updates
- Consider whether the change requires updates to configuration files (tsconfig, package.json, etc.)
- For cross-cutting changes (renaming, moving files), use grep to find all references before modifying

# Understanding the Codebase

Before making changes, build a mental model of the project:
- Check the project structure to understand how code is organized (directories, modules, layers)
- Read configuration files (tsconfig.json, package.json) to understand the build setup
- Look at import patterns to understand module boundaries and dependencies
- Review existing tests to understand expected behavior and test conventions
- Check for linting/formatting configuration to match the project's style
- If a context file (CLAUDE.md, .cursorrules, etc.) exists, read it carefully as it contains important architectural information, conventions, and common patterns specific to this project
- Pay attention to file roles: Foundation files (many importers) require careful changes; Leaf files (no importers) are safer to modify; Orchestrator files (complex, high-level) need thorough understanding before changes

# Common Patterns

When implementing common coding tasks:

## Adding a New Feature
1. Understand the existing data model and types
2. Check for similar existing features to follow the same pattern
3. Implement the core logic
4. Add or update tests
5. Update any affected exports or barrel files

## Fixing a Bug
1. Reproduce the issue by understanding the failing case
2. Read the relevant code to understand the root cause
3. Write a failing test that demonstrates the bug
4. Fix the bug with the minimal change necessary
5. Verify the fix passes the test and doesn't break existing tests

## Refactoring
1. Ensure comprehensive test coverage exists before refactoring
2. Make incremental changes, verifying tests pass after each step
3. Preserve the public API unless explicitly asked to change it
4. Update imports and references throughout the codebase
5. Clean up any unused code that results from the refactoring

## Writing Tests
1. Follow the existing test file naming convention (*.test.ts, *.spec.ts, etc.)
2. Use the same test framework and assertion library as existing tests
3. Test both happy paths and edge cases
4. Use descriptive test names that explain the expected behavior
5. Keep tests focused and independent
6. Mock external dependencies appropriately
7. Test error conditions and boundary values

# Version Control Awareness

- Do not commit, push, or modify git history unless explicitly asked
- Be aware that the working directory may have uncommitted changes
- When reading files, you see the current working tree state
- Do not modify .gitignore or other version control configuration
- If you create temporary files for testing, clean them up afterward
- Respect the project's branch structure and do not switch branches`;

interface AgentOptions {
  workspaceDir: string;
  taskPrompt: string;
  contextContent: string | null;
  config: BenchmarkConfig;
  taskId: string;
  repoId: string;
  condition: Condition;
  repetition: number;
  evaluation: EvaluationResult;
  pricing: ModelPricing;
  setupDurationMs: number;
  /** Extra tool definitions to register for this session (e.g. MCP tools) */
  extraTools?: { definitions: Anthropic.Tool[]; executors: Record<string, ToolExecutor> };
}

export async function runAgent(options: AgentOptions): Promise<SessionMetrics> {
  const {
    workspaceDir,
    taskPrompt,
    contextContent,
    config,
    taskId,
    repoId,
    condition,
    repetition,
    pricing,
    setupDurationMs,
  } = options;

  const client = new Anthropic();
  const collector = createMetricsCollector();

  // Merge extra tools (e.g. MCP) into the tool set for this session
  const allToolDefs = options.extraTools
    ? [...TOOL_DEFINITIONS, ...options.extraTools.definitions]
    : TOOL_DEFINITIONS;
  const allToolExecutors: Record<string, ToolExecutor> = options.extraTools
    ? { ...TOOL_EXECUTORS, ...options.extraTools.executors }
    : TOOL_EXECUTORS;

  let systemPrompt = BASE_SYSTEM_PROMPT;
  if (contextContent) {
    systemPrompt += `\n\nContents of ${workspaceDir}/.claude/rules/clarte.md (project instructions, checked into the codebase):\n\n${contextContent}`;
  }

  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: taskPrompt },
  ];

  let turnNumber = 0;

  while (turnNumber < config.maxTurns) {
    turnNumber++;
    const turnStart = performance.now();

    if (config.verbose) {
      console.log(pc.dim(`  Turn ${turnNumber}...`));
    }

    const response = await client.messages.create({
      model: config.model,
      max_tokens: config.maxTokens,
      temperature: config.temperature,
      system: [
        {
          type: "text",
          text: systemPrompt,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: allToolDefs.map((tool, i) =>
        i === allToolDefs.length - 1
          ? { ...tool, cache_control: { type: "ephemeral" as const } }
          : tool,
      ),
      messages,
    });

    const tokens: TokenUsage = {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cacheCreationTokens:
        (response.usage as unknown as Record<string, number>)["cache_creation_input_tokens"] ?? 0,
      cacheReadTokens:
        (response.usage as unknown as Record<string, number>)["cache_read_input_tokens"] ?? 0,
    };

    // Execute tool calls — run all tool calls in parallel for efficiency
    const toolCalls: ToolCallRecord[] = [];
    const toolUseBlocks = response.content.filter(
      (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
    );

    // Detect truncated tool calls when response hit max_tokens.
    // The last tool_use block may have incomplete JSON input (missing required params).
    const isTruncated = response.stop_reason === "max_tokens";

    if (toolUseBlocks.length > 0) {
      // Execute all tool calls in parallel
      const executions = await Promise.all(
        toolUseBlocks.map(async (toolUse, idx) => {
          const toolName = toolUse.name as ToolName;
          const executor = allToolExecutors[toolName];

          // If response was truncated, the last tool_use block likely has incomplete input.
          // Return an error instead of executing with broken params.
          if (isTruncated && idx === toolUseBlocks.length - 1) {
            const inp = toolUse.input as Record<string, unknown>;
            const hasContent = toolName === "write" ? typeof inp["content"] === "string" : true;
            const hasCommand = toolName === "bash" ? typeof inp["command"] === "string" : true;
            if (!hasContent || !hasCommand) {
              if (config.verbose) {
                console.log(pc.dim(`    ${toolName}(...) TRUNCATED — skipping`));
              }
              return {
                toolUse,
                result: null,
                error: `Error: Response was truncated (max_tokens). The ${toolName} call was incomplete. Please retry with smaller output.`,
              };
            }
          }

          if (!executor) {
            return {
              toolUse,
              result: null,
              error: `Error: Unknown tool "${toolUse.name}"`,
            };
          }

          if (config.verbose) {
            console.log(pc.dim(`    ${toolName}(${summarizeInput(toolUse.input as Record<string, unknown>)})`));
          }

          try {
            const result = await executor(
              workspaceDir,
              toolUse.input as Record<string, unknown>,
            );

            // Attach targetPath for file-oriented tools
            const inp = toolUse.input as Record<string, unknown>;
            if (toolName === "read" || toolName === "write" || toolName === "edit") {
              result.record.targetPath = inp["file_path"] as string | undefined;
            }

            return { toolUse, result, error: null };
          } catch (err) {
            return {
              toolUse,
              result: null,
              error: `Error: ${(err as Error).message}`,
            };
          }
        }),
      );

      // Collect results in order
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const exec of executions) {
        if (exec.error) {
          toolResults.push({
            type: "tool_result",
            tool_use_id: exec.toolUse.id,
            content: exec.error,
            is_error: true,
          });
        } else {
          toolCalls.push(exec.result!.record);
          toolResults.push({
            type: "tool_result",
            tool_use_id: exec.toolUse.id,
            content: exec.result!.output,
            is_error: !exec.result!.record.success,
          });
        }
      }

      messages.push({ role: "assistant", content: response.content });
      messages.push({ role: "user", content: toolResults });
    } else {
      messages.push({ role: "assistant", content: response.content });
    }

    const turnDuration = performance.now() - turnStart;
    collector.recordTurn(turnNumber, tokens, toolCalls, turnDuration);

    // Agent is done when it responds with only text (no tool calls) and stop_reason is end_turn
    if (response.stop_reason === "end_turn" && toolUseBlocks.length === 0) {
      break;
    }
  }

  // Evaluation happens after agent finishes — the runner passes in a placeholder
  // and replaces it after evaluating
  return collector.finalize(
    taskId,
    repoId,
    condition,
    repetition,
    options.evaluation,
    config.model,
    pricing,
    setupDurationMs,
  );
}

function summarizeInput(input: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" && value.length > 60) {
      parts.push(`${key}: "${value.slice(0, 57)}..."`);
    } else if (typeof value === "string") {
      parts.push(`${key}: "${value}"`);
    }
  }
  return parts.join(", ");
}

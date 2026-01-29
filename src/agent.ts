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

const BASE_SYSTEM_PROMPT = `You are an expert software engineer. You have access to tools to read, write, edit, search, and run commands in the workspace.

Complete the task given to you. Work step by step:
1. First explore the codebase to understand its structure
2. Plan your approach
3. Implement the changes
4. Verify your changes work (run tests if applicable)

When you have completed the task, provide a brief summary of what you did. Stop responding when there is nothing left to do.`;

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
  /** Extra tool definitions to add (e.g. MCP tools) */
  extraToolDefinitions?: Anthropic.Tool[];
  /** Extra tool executors to add (keyed by tool name) */
  extraToolExecutors?: Record<string, ToolExecutor>;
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
    extraToolDefinitions,
    extraToolExecutors,
  } = options;

  const client = new Anthropic();
  const collector = createMetricsCollector();

  // Merge standard + extra tools
  const allToolDefs = extraToolDefinitions
    ? [...TOOL_DEFINITIONS, ...extraToolDefinitions]
    : TOOL_DEFINITIONS;
  const allToolExecs: Record<string, ToolExecutor> = extraToolExecutors
    ? { ...TOOL_EXECUTORS, ...extraToolExecutors }
    : TOOL_EXECUTORS;

  let systemPrompt = BASE_SYSTEM_PROMPT;
  if (contextContent) {
    systemPrompt += `\n\n---\n\nThe following is the project's context file (CLAUDE.md) which describes the codebase architecture, patterns, and conventions:\n\n${contextContent}`;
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
          const executor = allToolExecs[toolName];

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

import { readFile } from "node:fs/promises";
import { join } from "node:path";

interface PromptIndex {
  fileCount: number;
  keywords: Record<string, Array<{ f: string; w: number }>>;
  neighbors?: Record<
    string,
    {
      importers: Array<{ f: string; tw: number }>;
      dependencies?: string[];
      cochange: string[];
      lag: string[];
    }
  >;
  significance?: Record<string, number>;
  fileMeta?: Record<string, { cochange?: string; test?: string }>;
}

const MIN_KEYWORD_LENGTH = 3;
const IDF_FLOOR = 0.5;
const PROPAGATION_DECAY = 0.3;
const COCHANGE_DECAY = 0.5;
const LAG_DECAY = 0.3;
const DEPENDENCIES_DECAY = 0.25;
const SIGNIFICANCE_MULTIPLIER = 4;
const MAX_RESULTS = 7;

const TRIVIAL = new Set([
  "yes", "no", "ok", "okay", "sure", "continue",
  "looks good", "lgtm", "go ahead", "proceed",
]);

function splitId(name: string): string[] {
  const parts = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  const words: string[] = [];
  for (const part of parts) {
    const splits = part.replace(/([a-z0-9])([A-Z])/g, "$1\0$2").split("\0");
    for (const w of splits) {
      if (w.length >= MIN_KEYWORD_LENGTH) words.push(w.toLowerCase());
    }
  }
  return words;
}

/** Convergent accumulation: bonus when file is reached by multiple paths. */
function accumulate(current: number, incoming: number): number {
  if (incoming > current) return incoming;
  if (current > 0) return current + 0.1 * incoming;
  return incoming;
}

export interface PromptContextResult {
  text: string;
  matchedFiles: string[];
}

/**
 * Simulate the UserPromptSubmit hook matching algorithm.
 * Outputs a concise routing table (file paths + confidence + match reason).
 * Does NOT inject per-file dossier content - that's the read hook's job.
 */
interface ExtractionResult {
  files: string[];
  concepts: string[];
  taskType: string;
}

/**
 * Extract entities from a prompt using Haiku.
 * Returns null on any error (missing key, timeout, bad response).
 */
async function extractEntities(prompt: string): Promise<ExtractionResult | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 256,
        messages: [{
          role: "user",
          content: `Extract entities from this coding task prompt. Return JSON only, no explanation.\n\nPrompt: "${prompt}"\n\nReturn: {"files": ["filename or partial path"], "concepts": ["domain concept"], "taskType": "bugfix|feature|refactor|test|docs|other"}`,
        }],
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;
    const data = (await response.json()) as {
      content: Array<{ type: string; text?: string }>;
    };
    const text = data.content.find((c) => c.type === "text")?.text;
    if (!text) return null;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as ExtractionResult;
    return {
      files: Array.isArray(parsed.files) ? parsed.files : [],
      concepts: Array.isArray(parsed.concepts) ? parsed.concepts : [],
      taskType: typeof parsed.taskType === "string" ? parsed.taskType : "other",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export interface BuildPromptContextOptions {
  useLLM?: boolean;
}

export async function buildPromptContext(
  workspaceDir: string,
  taskPrompt: string,
  options?: BuildPromptContextOptions,
): Promise<PromptContextResult | null> {
  // Skip short or trivial prompts
  if (taskPrompt.length < 10) return null;
  const trimmed = taskPrompt.trim().toLowerCase();
  if (TRIVIAL.has(trimmed)) return null;

  // Load prompt index
  let index: PromptIndex;

  try {
    const indexContent = await readFile(
      join(workspaceDir, ".clarte", "hooks", "prompt-index.json"),
      "utf-8",
    );
    index = JSON.parse(indexContent);
  } catch {
    return null;
  }

  // Tokenize prompt including camelCase splits (no stopword filtering)
  const rawTokens = taskPrompt
    .toLowerCase()
    .split(/[^a-zA-Z0-9]+/)
    .filter((t) => t.length >= MIN_KEYWORD_LENGTH);

  const tokens = new Set<string>(rawTokens);
  for (const token of rawTokens) {
    for (const word of splitId(token)) {
      tokens.add(word);
    }
  }

  // LLM-enhanced keywords: extract entities and append to token set
  if (options?.useLLM) {
    const extraction = await extractEntities(taskPrompt);
    if (extraction) {
      for (const file of extraction.files) {
        for (const part of file.split(/[/\\.]/).filter((p) => p.length >= MIN_KEYWORD_LENGTH)) {
          tokens.add(part.toLowerCase());
        }
      }
      for (const concept of extraction.concepts) {
        for (const part of concept.split(/[\s-]+/).filter((p) => p.length >= MIN_KEYWORD_LENGTH)) {
          tokens.add(part.toLowerCase());
        }
      }
    }
  }

  // Score files: tierWeight * IDF * (1 + significance * SIGNIFICANCE_MULTIPLIER)
  const fileScores = new Map<string, number>();
  const fileKeywords = new Map<string, Set<string>>();

  for (const token of tokens) {
    const entries = index.keywords[token];
    if (!entries || entries.length === 0) continue;
    const idf = Math.max(Math.log2(index.fileCount / entries.length), IDF_FLOOR);
    for (const entry of entries) {
      const sig = (index.significance?.[entry.f]) ?? 0;
      const contribution = entry.w * idf * (1 + sig * SIGNIFICANCE_MULTIPLIER);
      fileScores.set(entry.f, accumulate(fileScores.get(entry.f) ?? 0, contribution));

      let kws = fileKeywords.get(entry.f);
      if (!kws) {
        kws = new Set();
        fileKeywords.set(entry.f, kws);
      }
      kws.add(token);
    }
  }

  if (fileScores.size === 0) return null;

  // Track propagation sources
  const propagationSource = new Map<string, string>();

  // Top 10 seeds for 1-hop propagation with convergent accumulation
  const seeds = [...fileScores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

  if (index.neighbors) {
    for (const [seedFile, seedScore] of seeds) {
      const n = index.neighbors[seedFile];
      if (!n) continue;

      const cochangeScore = seedScore * PROPAGATION_DECAY * COCHANGE_DECAY;
      const lagScore = seedScore * PROPAGATION_DECAY * LAG_DECAY;
      const depScore = seedScore * DEPENDENCIES_DECAY;

      for (const entry of n.importers) {
        const importerScore = seedScore * PROPAGATION_DECAY * (entry.tw ?? 1);
        const cur = fileScores.get(entry.f) ?? 0;
        const newScore = accumulate(cur, importerScore);
        if (newScore !== cur) {
          fileScores.set(entry.f, newScore);
          if (!fileKeywords.has(entry.f)) propagationSource.set(entry.f, seedFile);
        }
      }
      for (const f of n.cochange) {
        const cur = fileScores.get(f) ?? 0;
        const newScore = accumulate(cur, cochangeScore);
        if (newScore !== cur) {
          fileScores.set(f, newScore);
          if (!fileKeywords.has(f)) propagationSource.set(f, seedFile);
        }
      }
      for (const f of n.lag) {
        const cur = fileScores.get(f) ?? 0;
        const newScore = accumulate(cur, lagScore);
        if (newScore !== cur) {
          fileScores.set(f, newScore);
          if (!fileKeywords.has(f)) propagationSource.set(f, seedFile);
        }
      }
      for (const f of (n.dependencies ?? [])) {
        const cur = fileScores.get(f) ?? 0;
        const newScore = accumulate(cur, depScore);
        if (newScore !== cur) {
          fileScores.set(f, newScore);
          if (!fileKeywords.has(f)) propagationSource.set(f, seedFile);
        }
      }
    }
  }

  const matched = [...fileScores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_RESULTS);

  if (matched.length === 0) return null;

  // Build routing table (concise: file path + confidence + match reason)
  const topScore = matched[0]![1];
  const lines: string[] = ["Relevant files for this task:"];

  for (let i = 0; i < matched.length; i++) {
    const [fp, score] = matched[i]!;
    const ratio = topScore > 0 ? score / topScore : 0;
    const confidence = ratio >= 0.6 ? "high" : ratio >= 0.3 ? "medium" : "low";

    const kws = fileKeywords.get(fp);
    const propFrom = propagationSource.get(fp);
    let sourceDesc: string;

    if (kws && kws.size > 0) {
      sourceDesc = "keyword: " + [...kws].slice(0, 3).map((k) => `"${k}"`).join(", ");
    } else if (propFrom) {
      const n = index.neighbors?.[propFrom];
      let ptype = "related";
      if (n) {
        if ((n.importers ?? []).some((e) => e.f === fp)) ptype = "importer";
        else if ((n.dependencies ?? []).includes(fp)) ptype = "dependency";
        else if ((n.cochange ?? []).includes(fp)) ptype = "co-change";
        else if ((n.lag ?? []).includes(fp)) ptype = "lag";
      }
      sourceDesc = ptype + " partner of " + propFrom;
    } else {
      sourceDesc = "keyword";
    }

    lines.push(`${i + 1}. ${fp} (${confidence} - ${sourceDesc})`);

    // Add context sub-line from fileMeta (cochange + test)
    const meta = index.fileMeta?.[fp];
    if (meta) {
      const parts: string[] = [];
      if (meta.cochange) parts.push("co-change: " + meta.cochange);
      if (meta.test) parts.push("test: " + meta.test);
      if (parts.length > 0) lines.push("   " + parts.join(" | "));
    }
  }

  return lines.length > 1
    ? { text: lines.join("\n"), matchedFiles: matched.map(([fp]) => fp) }
    : null;
}

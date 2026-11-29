/**
 * OpenRouter access with cost control (Chat Completions API).
 *
 * - Model lists come from the environment, free models first. OpenRouter's `models` array tries
 *   them in order and falls back on any error (rate limit, downtime).
 * - `provider.require_parameters` routes only to endpoints that support what we send
 *   (tools, json_schema). `provider.data_collection` defaults to "deny": health-profile text
 *   must not go to providers that train on prompts.
 * - Every call's cost (usage.cost, USD credits) is recorded; calls stop at the monthly cap.
 */
import { gte, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { aiUsage } from "../db/schema";
import { env } from "../env";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 60_000;

const list = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

export const MODELS = {
  /** Nouri chat, summaries. */
  chat: list(env.OPENROUTER_CHAT_MODELS),
  /** Premium "in depth" Nouri answers. */
  deep: list(env.OPENROUTER_DEEP_MODELS),
  /** Nutrition label reading: must accept images and json_schema. */
  vision: list(env.OPENROUTER_VISION_MODELS),
};
export type ModelTier = keyof typeof MODELS;

// ---- Chat Completions types (the subset we use) ----
export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};
export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
export type ChatMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string | ContentPart[] }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
export type ToolDef = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};
export type Usage = {
  prompt_tokens?: number;
  completion_tokens?: number;
  cost?: number;
  prompt_tokens_details?: { cached_tokens?: number };
};
export type ChatResponse = {
  id: string;
  model: string;
  choices: {
    finish_reason: string | null;
    message: {
      role: "assistant";
      content: string | null;
      tool_calls?: ToolCall[];
    };
  }[];
  usage?: Usage;
};

export class AiUnavailableError extends Error {
  constructor(
    readonly reason: "no_key" | "budget" | "rate_limited" | "upstream",
  ) {
    super(
      {
        no_key: "AI is not configured.",
        budget: "AI budget for this month is used up.",
        rate_limited: "Nouri is busy right now. Please try again in a minute.",
        upstream: "Nouri could not answer right now. Please try again.",
      }[reason],
    );
    this.name = "AiUnavailableError";
  }
}

type CompleteBody = {
  messages: ChatMessage[];
  tools?: ToolDef[];
  max_tokens: number;
  response_format?: Record<string, unknown>;
  temperature?: number;
  /** Offline jobs may wait longer than the 60 s default used for users. */
  timeoutMs?: number;
};

/** POST to OpenRouter with the retry rules shared by streaming and non-streaming calls. */
async function post(tier: ModelTier, body: CompleteBody, stream: boolean): Promise<Response> {
  const { timeoutMs, ...requestBody } = body;
  if (!env.OPENROUTER_API_KEY) throw new AiUnavailableError("no_key");
  const models = MODELS[tier];
  if (models.length === 0) throw new AiUnavailableError("no_key");

  const send = (list = models) =>
    fetch(ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "content-type": "application/json",
        "HTTP-Referer": env.PUBLIC_API_URL,
        "X-OpenRouter-Title": "NutriScan",
      },
      body: JSON.stringify({
        models: list,
        ...requestBody,
        ...(body.tools ? { tool_choice: "auto" } : {}),
        ...(stream ? { stream: true, usage: { include: true } } : {}),
        provider: {
          require_parameters: true,
          data_collection: env.OPENROUTER_DATA_COLLECTION,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs ?? TIMEOUT_MS),
    });

  let res: Response;
  try {
    res = await send();
  } catch (first) {
    // A dropped connection (no response at all) is retried once; a timeout is not.
    if (first instanceof Error && first.name === "TimeoutError")
      throw new AiUnavailableError("rate_limited");
    try {
      res = await send();
    } catch (err) {
      const cause =
        err instanceof Error && err.cause instanceof Error
          ? ` (${err.cause.message})`
          : "";
      console.error(
        `[ai] OpenRouter request failed: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}${cause}`,
      );
      throw new AiUnavailableError("upstream");
    }
  }

  // Free models share a rate-limited pool: wait for the reset (at most 8 s) and retry twice.
  for (let attempt = 0; attempt < 2 && res.status === 429; attempt++) {
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    const waitMs =
      Number.isFinite(reset) && reset > Date.now()
        ? Math.min(reset - Date.now(), 8000)
        : 3000 * (attempt + 1);
    await new Promise((r) => setTimeout(r, waitMs));
    try {
      res = await send();
    } catch {
      break;
    }
  }
  if (res.status === 429) throw new AiUnavailableError("rate_limited");
  // Out of OpenRouter credits: paid models fail, but the free ones in the list still work.
  const free = models.filter((m) => m.endsWith(":free"));
  if (res.status === 402 && free.length && free.length < models.length) {
    console.warn("[ai] OpenRouter credits used up; using free models only");
    res = await send(free).catch(() => res);
  }
  if (res.status === 402) throw new AiUnavailableError("budget");
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    console.error(`[ai] OpenRouter HTTP ${res.status}: ${detail}`);
    throw new AiUnavailableError("upstream");
  }
  return res;
}

export async function complete(tier: ModelTier, body: CompleteBody): Promise<ChatResponse> {
  const res = await post(tier, body, false);
  const data = (await res.json()) as ChatResponse & {
    error?: { message?: string };
  };
  if (data.error || !data.choices?.length) {
    console.error(
      `[ai] OpenRouter error: ${data.error?.message ?? "no choices"}`,
    );
    throw new AiUnavailableError("upstream");
  }
  return data;
}

type StreamChunk = {
  id?: string;
  model?: string;
  error?: { message?: string };
  usage?: Usage;
  choices?: {
    finish_reason?: string | null;
    delta?: {
      content?: string | null;
      tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
    };
  }[];
};

/**
 * Same as complete(), but streams: `onText` receives each text fragment as it arrives.
 * Tool-call fragments are assembled, so the return value has the same shape as complete().
 */
export async function completeStream(
  tier: ModelTier,
  body: CompleteBody,
  onText: (fragment: string) => void,
): Promise<ChatResponse> {
  const res = await post(tier, body, true);
  if (!res.body) throw new AiUnavailableError("upstream");
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let model = "";
  let id = "";
  let finish: string | null = null;
  let usage: Usage | undefined;
  const calls: ToolCall[] = [];

  const handle = (line: string) => {
    if (!line.startsWith("data:")) return; // ": OPENROUTER PROCESSING" keep-alives
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    let chunk: StreamChunk;
    try {
      chunk = JSON.parse(payload);
    } catch {
      return;
    }
    if (chunk.error) {
      console.error(`[ai] OpenRouter stream error: ${chunk.error.message ?? "unknown"}`);
      throw new AiUnavailableError("upstream");
    }
    if (chunk.model) model = chunk.model;
    if (chunk.id) id = chunk.id;
    if (chunk.usage) usage = chunk.usage;
    const choice = chunk.choices?.[0];
    if (!choice) return;
    if (choice.finish_reason) finish = choice.finish_reason;
    const delta = choice.delta ?? {};
    if (delta.content) {
      content += delta.content;
      onText(delta.content);
    }
    for (const tc of delta.tool_calls ?? []) {
      const slot = (calls[tc.index] ??= { id: "", type: "function", function: { name: "", arguments: "" } });
      if (tc.id) slot.id = tc.id;
      if (tc.function?.name) slot.function.name += tc.function.name;
      if (tc.function?.arguments) slot.function.arguments += tc.function.arguments;
    }
  };

  for await (const part of res.body as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(part, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      handle(buffer.slice(0, nl).trim());
      buffer = buffer.slice(nl + 1);
    }
  }
  if (buffer.trim()) handle(buffer.trim());

  const toolCalls = calls.filter(Boolean).map((c, i) => ({ ...c, id: c.id || `call_${i}` }));
  return {
    id,
    model,
    usage,
    choices: [
      {
        finish_reason: finish,
        message: { role: "assistant", content: content || null, ...(toolCalls.length ? { tool_calls: toolCalls } : {}) },
      },
    ],
  };
}

let spendCache: { at: number; month: string; usd: number } | null = null;
const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);

export async function monthSpendUsd(db: Db): Promise<number> {
  const month = monthKey();
  if (
    spendCache &&
    spendCache.month === month &&
    Date.now() - spendCache.at < 30_000
  )
    return spendCache.usd;
  const [row] = await db
    .select({ usd: sql<string>`coalesce(sum(${aiUsage.costUsd}), 0)` })
    .from(aiUsage)
    .where(gte(aiUsage.createdAt, new Date(`${month}-01T00:00:00Z`)));
  spendCache = { at: Date.now(), month, usd: Number(row?.usd ?? 0) };
  return spendCache.usd;
}

export async function assertBudget(db: Db) {
  if (!env.OPENROUTER_API_KEY) throw new AiUnavailableError("no_key");
  if ((await monthSpendUsd(db)) >= env.AI_MONTHLY_BUDGET_USD)
    throw new AiUnavailableError("budget");
}

/** Records the call; OpenRouter reports the real cost in usage.cost (USD credits, 0 for free models). */
export async function recordUsage(
  db: Db,
  userId: string | null,
  feature: string,
  res: Pick<ChatResponse, "model" | "usage">,
) {
  const u = res.usage ?? {};
  const cost = Number.isFinite(u.cost) ? Number(u.cost) : 0;
  if (spendCache) spendCache.usd += cost;
  await db.insert(aiUsage).values({
    userId,
    feature,
    model: res.model ?? "unknown",
    inputTokens: u.prompt_tokens ?? 0,
    cacheReadTokens: u.prompt_tokens_details?.cached_tokens ?? 0,
    outputTokens: u.completion_tokens ?? 0,
    costUsd: cost.toFixed(6),
  });
  return cost;
}

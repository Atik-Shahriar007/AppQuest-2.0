/**
 * Streams one Nouri answer from POST /api/nouri/stream (server-sent events).
 * Uses expo/fetch, which exposes a readable body on iOS, Android and web.
 */
import { fetch as expoFetch } from "expo/fetch";
import { getApiBaseUrl } from "@/lib/api-base";
import { getAccessToken } from "@/lib/supabase";

export type NouriFinal = {
  conversationId: string;
  text: string;
  products: string[];
  followups: string[];
  proposedPreferences: string[];
  model: string;
  usedPass: boolean;
};

export type StreamHandlers = {
  onStatus?: (label: string) => void;
  onDelta?: (text: string) => void;
  onReset?: () => void;
};

export class NouriStreamError extends Error {}

export async function streamNouri(
  input: { conversationId?: string; message: string; productId?: string; deep?: boolean },
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<NouriFinal> {
  const token = await getAccessToken();
  const res = await expoFetch(`${getApiBaseUrl()}/api/nouri/stream`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "text/event-stream",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(input),
    signal,
  });
  if (res.status === 401) throw new NouriStreamError("UNAUTHORIZED");
  if (!res.ok || !res.body) throw new NouriStreamError("ai_unavailable");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let final: NouriFinal | null = null;
  let failure: string | null = null;

  const handleEvent = (block: string) => {
    let event = "message";
    const data: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
    }
    if (!data.length) return;
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(data.join("\n"));
    } catch {
      return;
    }
    if (event === "delta") handlers.onDelta?.(String(payload.text ?? ""));
    else if (event === "status") handlers.onStatus?.(String(payload.label ?? ""));
    else if (event === "reset") handlers.onReset?.();
    else if (event === "done") final = payload as unknown as NouriFinal;
    else if (event === "error") failure = String(payload.message ?? "ai_unavailable");
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) >= 0) {
      handleEvent(buffer.slice(0, idx));
      buffer = buffer.slice(idx + 2);
    }
  }
  if (buffer.trim()) handleEvent(buffer);
  if (failure) throw new NouriStreamError(failure);
  if (!final) throw new NouriStreamError("ai_unavailable");
  return final;
}

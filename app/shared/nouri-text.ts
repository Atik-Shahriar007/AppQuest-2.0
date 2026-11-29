/**
 * Nouri ends an answer with one line of suggested next questions:
 *   [[next]] Question one | Question two | Question three
 * The server cuts it off before saving; the app hides it while the answer streams in.
 * Models sometimes write "[[q1 | q2]]" instead, so any last line starting with "[[" counts.
 */
const MARKER = /(?:^|\n)[ \t]*\[\[(?:next\]\])?([^\n]*)$/i;
/** Tool-call syntax some models print as text when tools are not offered. */
const LEAKED_TOOLS =
  /<[｜|]?\s*(?:DSML|tool_calls?|function_calls?|invoke)\b[\s\S]*$/i;

export function splitFollowups(text: string): {
  body: string;
  followups: string[];
} {
  const clean = text.replace(LEAKED_TOOLS, "").trimEnd();
  const m = MARKER.exec(clean);
  if (!m) return { body: clean, followups: [] };
  const followups = m[1]
    .replace(/\]\]\s*$/, "")
    .split("|")
    .map((q) => q.trim().replace(/^(?:[-*"\s]+|\d+[.)]\s+)|["\s]+$/g, ""))
    .filter((q) => q.length >= 4 && q.length <= 80)
    .slice(0, 3);
  return { body: clean.slice(0, m.index).trimEnd(), followups };
}

/** While streaming: hide the follow-up line, including a marker that is only half written. */
export function hideTrailingMarker(text: string): string {
  const t = text.replace(LEAKED_TOOLS, "");
  const lineStart = t.lastIndexOf("\n") + 1;
  const last = t.slice(lineStart).trimStart();
  if (last === "[" || last.startsWith("[["))
    return t.slice(0, lineStart).trimEnd();
  return t.trimEnd();
}

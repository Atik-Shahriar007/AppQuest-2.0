/**
 * Small Markdown reader for Nouri's answers. Models write Markdown; React Native has no HTML,
 * so we turn the text into blocks and inline runs that the app renders with its own type.
 *
 * Tolerant by design: it runs on every streamed chunk, so half-written syntax ("**Pran")
 * must render as plain text, never as stray asterisks.
 */

export type Inline = { text: string; bold?: boolean; italic?: boolean; code?: boolean };

export type Block =
  | { type: "heading"; level: 1 | 2 | 3; inlines: Inline[] }
  | { type: "paragraph"; inlines: Inline[] }
  | { type: "bullets"; items: Inline[][] }
  | { type: "numbers"; start: number; items: Inline[][] }
  | { type: "takeaway"; label: string; inlines: Inline[] };

const TAKEAWAY = /^(?:\*\*|__)?(bottom line|in short|takeaway|key takeaway|summary|সংক্ষেপে|মূল কথা)(?:\*\*|__)?\s*[:：]\s*(?:\*\*|__)?\s*/i;

/** Plain-text cleanup applied before parsing. */
function tidy(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    .replace(/\s+—\s+/g, ", ") // em dash between clauses
    .replace(/—/g, "-")
    .replace(/–/g, "-")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
    .replace(/\[([^\]]+)\]\((?:[^)]*)\)/g, "$1"); // links -> their text
}

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  // Complete pairs only. Order matters: ** before *.
  const re = /(\*\*|__)(.+?)\1|`([^`]+)`|(?<![\w*])\*(?!\s)([^*\n]+?)\*(?!\w)|(?<![\w_])_(?!\s)([^_\n]+?)_(?!\w)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const plain = (t: string) => {
    // Unmatched markers left by a half-streamed chunk are hidden, not shown.
    const cleaned = t.replace(/\*\*|__/g, "").replace(/(^|\s)\*(?=\S)/g, "$1").replace(/(?<=\S)\*(\s|$)/g, "$1");
    if (cleaned) out.push({ text: cleaned });
  };
  while ((m = re.exec(src))) {
    if (m.index > last) plain(src.slice(last, m.index));
    if (m[2] !== undefined) {
      // Bold may contain italics; keep it simple and flatten.
      out.push({ text: m[2].replace(/\*|_/g, ""), bold: true });
    } else if (m[3] !== undefined) out.push({ text: m[3], code: true });
    else if (m[4] !== undefined) out.push({ text: m[4], italic: true });
    else if (m[5] !== undefined) out.push({ text: m[5], italic: true });
    last = re.lastIndex;
  }
  if (last < src.length) plain(src.slice(last));
  return out;
}

const BULLET = /^\s*(?:[-*+•●▪]|•)\s+(.*)$/;
const NUMBER = /^\s*(\d{1,2})[.)]\s+(.*)$/;
const HEADING = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/;
const BOLD_LINE_HEADING = /^\s*\*\*([^*]{2,60})\*\*\s*:?\s*$/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}/;

export function parseMarkdown(raw: string): Block[] {
  const lines = tidy(raw).split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];

  const flush = () => {
    if (para.length) {
      const text = para.join(" ").trim();
      if (text) pushText(text);
      para = [];
    }
  };
  const pushText = (text: string) => {
    const t = TAKEAWAY.exec(text);
    if (t) {
      const label = t[1].charAt(0).toUpperCase() + t[1].slice(1).toLowerCase();
      const rest = text.slice(t[0].length);
      blocks.push({ type: "takeaway", label, inlines: parseInline(rest.charAt(0).toUpperCase() + rest.slice(1)) });
    } else blocks.push({ type: "paragraph", inlines: parseInline(text) });
  };
  const lastList = (type: "bullets" | "numbers") => {
    const b = blocks[blocks.length - 1];
    return b && b.type === type ? b : null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (/^([-*_])\1{2,}$/.test(trimmed) || TABLE_RULE.test(trimmed)) {
      flush();
      continue;
    }
    if (trimmed.startsWith("|")) {
      // Tables become bullet rows: "cell: cell, cell".
      flush();
      const cells = trimmed.split("|").map((c) => c.trim()).filter(Boolean);
      if (cells.length) {
        const text = cells.length > 1 ? `${cells[0]}: ${cells.slice(1).join(", ")}` : cells[0];
        const list = lastList("bullets");
        if (list) list.items.push(parseInline(text));
        else blocks.push({ type: "bullets", items: [parseInline(text)] });
      }
      continue;
    }
    let m = HEADING.exec(line);
    if (m) {
      flush();
      const level = Math.min(3, Math.max(1, m[1].length - 1 || 1)) as 1 | 2 | 3;
      blocks.push({ type: "heading", level, inlines: parseInline(m[2]) });
      continue;
    }
    m = BOLD_LINE_HEADING.exec(line);
    if (m && !TAKEAWAY.test(trimmed)) {
      flush();
      blocks.push({ type: "heading", level: 3, inlines: [{ text: m[1].trim() }] });
      continue;
    }
    if (trimmed.startsWith(">")) {
      flush();
      pushText(trimmed.replace(/^>\s?/, ""));
      continue;
    }
    m = BULLET.exec(line);
    if (m) {
      flush();
      const list = lastList("bullets");
      if (list) list.items.push(parseInline(m[1]));
      else blocks.push({ type: "bullets", items: [parseInline(m[1])] });
      continue;
    }
    m = NUMBER.exec(line);
    if (m) {
      flush();
      const list = lastList("numbers");
      if (list) list.items.push(parseInline(m[2]));
      else blocks.push({ type: "numbers", start: Number(m[1]), items: [parseInline(m[2])] });
      continue;
    }
    // A continuation line indented under a list item joins that item.
    const prev = blocks[blocks.length - 1];
    if (!para.length && /^\s{2,}/.test(line) && prev && (prev.type === "bullets" || prev.type === "numbers")) {
      prev.items[prev.items.length - 1].push({ text: ` ${trimmed}` });
      continue;
    }
    if (TAKEAWAY.test(trimmed)) flush();
    para.push(trimmed);
  }
  flush();
  return blocks;
}

/** Plain text for copying or accessibility. */
export function toPlainText(raw: string): string {
  return parseMarkdown(raw)
    .map((b) => {
      const t = (xs: Inline[]) => xs.map((x) => x.text).join("");
      if (b.type === "bullets") return b.items.map((i) => `- ${t(i)}`).join("\n");
      if (b.type === "numbers") return b.items.map((i, n) => `${b.start + n}. ${t(i)}`).join("\n");
      if (b.type === "takeaway") return `${b.label}: ${t(b.inlines)}`;
      return t(b.inlines);
    })
    .join("\n\n");
}

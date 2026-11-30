/**
 * Nouri, the personal nutrition assistant.
 *
 * - Product facts come only from our catalog through tools; Nouri never changes a score.
 * - Memory: the health profile (read-only, every turn), preferences the user confirmed, and
 *   summaries of past conversations (searched with Postgres full-text search).
 * - New preferences are only PROPOSED; the app asks the user to confirm before they are kept.
 */
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/client";
import {
  aiUsage,
  nouriConversations,
  nouriMessages,
  profiles,
  userMemories,
} from "../db/schema";
import {
  betterAlternatives,
  getProduct,
  passesModes,
  searchProducts,
  type Modes,
} from "../catalog";
import type { CatalogProduct } from "../../shared/catalog/types";
import {
  assertBudget,
  complete,
  completeStream,
  recordUsage,
  type ChatMessage,
  type ToolDef,
} from "./client";
import { catalogOverview, levels, perPack, profileNotes, rankProducts, RANK_FIELDS, type RankField, type ServerHealth } from "./nouri-facts";
import { splitFollowups } from "../../shared/nouri-text";

const MAX_TOOL_ROUNDS = 5;
const HISTORY_MESSAGES = 12;

/** Stable instructions: identical bytes on every request so the prefix caches. */
const SYSTEM = `You are Nouri, the nutrition assistant inside NutriScan, an app for packaged foods sold in Bangladesh. You talk like a knowledgeable friend who reads labels: direct, warm, specific.

The catalog. ${catalogOverview()}

Facts:
- Product facts (nutrients, ingredients, scores, halal and child labels) come only from your tools. Never guess them. If a product is not in the catalog, say so in one line, offer the closest catalog product if there is one, and suggest scanning the pack.
- Quote numbers from the tools exactly, including perPack and levels. Do not do your own arithmetic when the tool already gives the figure.
- The NutriScan score (0-100) comes from fixed rules. Never change or re-estimate it. Say "estimated" when scoreStatus is "estimated".
- Halal: report only the recorded status. "Not verified" means unknown, not haram.
- Do not invent recalls, safety incidents or health claims.

Picking tools:
- "Which has the most / least X", "best in an aisle", "lowest sugar drinks": call rank_products once. Do not run many searches.
- A named product: search_products, then get_product.
- When a product scores below 60, also call get_alternatives and name the best option.
- Two or more named products: compare_products.
- General nutrition questions (what is E211, how much sugar a day) need no tool. Add catalog products only if it helps.

Personalising:
- The user's profile is below. Use it only where it changes the advice, in one short clause (for example "With diabetes, ..."). The tools give profileNotes per product: mention any allergy or intolerance note first and clearly.
- Do not bring up the profile on questions it does not affect. General questions about an additive or a nutrient get a general answer with no profile mention.
- Add one short line suggesting a doctor or registered dietitian only when the user's own message is about a health condition, medicine, pregnancy, an eating disorder or a severe allergy, and only if an earlier answer in this chat has not already said it. Never call a food safe for a severe allergy.
- If the user states a lasting preference or restriction ("I avoid palm oil", "I am vegetarian"), call propose_preference once and say you can remember it if they confirm.
- When earlier chats might help ("like last time"), use search_past_conversations.

Stay on topic: food, nutrition, catalog products and using NutriScan. Decline anything else in one friendly sentence and offer a food question instead.

Writing the answer (the app renders Markdown):
- Answer in the user's language (English or Bangla). In Bangla keep product names and units as the tool returns them.
- First line: the direct verdict in one sentence, with the score. No greeting, no "Great question", no restating the question.
- Then at most 4 bullets ("- "), one line each, the most useful facts first: the main reason for the score, the key number per pack, additive concerns in plain words, the profile note.
- Product lists: at most 5 products, best first, one line each: **Name**: score, the one number that matters.
- Comparisons: one bullet per thing compared, written "Sugar: **A** 11 g vs **B** 0 g per 100 ml".
- Write each catalog product's name in bold exactly as the tool returned it. The app turns bold names into product cards, so never write ids, links or image URLs.
- Bold only product names and key numbers. Give numbers with units and basis ("**13 g sugar per 100 ml**", "about **6 teaspoons** in the 200 ml pack").
- When the answer has more than 4 lines, end the body with "Bottom line:" (in Bangla "মূল কথা:") and one practical sentence (what to buy, how much, what to swap).
- Keep most answers under 120 words. No tables, emoji, headings, horizontal rules or em dashes (use a comma or a hyphen).
- Last line, always: [[next]] followed by 2 or 3 short questions the user might tap next, separated by " | ". Write them from the user's side, in the user's language, under 45 characters each, specific to this answer (for example "Better juice for kids?" or "How much sugar is in 7up?"). Never ask a question the answer already covered.`;

const toolSpecs = [
  {
    name: "search_products",
    description:
      "Search the NutriScan catalog by name, brand or category (e.g. 'mango drink', 'noodles', 'Pran chanachur'). Returns up to 8 products with id, score and labels. Use before get_product when you do not know the id.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to search for" },
      },
      required: ["query"],
    },
  },
  {
    name: "rank_products",
    description:
      "Rank food products by score, by one nutrient, or by fewest additives, optionally within one aisle. Use for 'which has the most protein', 'least sugar drinks', 'best chips', 'fewest additives'. Respects the user's Halal and Child Safe modes.",
    input_schema: {
      type: "object",
      properties: {
        sortBy: { type: "string", enum: Object.keys(RANK_FIELDS) },
        order: { type: "string", enum: ["asc", "desc"], description: "Default: desc for score, protein and fibre; asc for the rest" },
        aisle: { type: "string", description: "An aisle name from the catalog list, or all_drinks, or all_food. Omit for all food." },
        limit: { type: "integer", minimum: 1, maximum: 10 },
      },
      required: ["sortBy"],
    },
  },
  {
    name: "get_product",
    description:
      "Full details of one product: nutrients per 100 g/ml (with which values are estimated), score breakdown, ingredients, halal and child labels. For personal and home care products: ingredients and safety notes (no food score).",
    input_schema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
    },
  },
  {
    name: "get_alternatives",
    description:
      "Products in the same category with a higher score, filtered by the user's Halal and Child Safe modes.",
    input_schema: {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
    },
  },
  {
    name: "compare_products",
    description:
      "Side-by-side score components and key nutrients for 2 to 4 products.",
    input_schema: {
      type: "object",
      properties: {
        ids: {
          type: "array",
          items: { type: "string" },
          minItems: 2,
          maxItems: 4,
        },
      },
      required: ["ids"],
    },
  },
  {
    name: "search_past_conversations",
    description: "Search summaries of this user's earlier Nouri conversations.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string" } },
      required: ["query"],
    },
  },
  {
    name: "propose_preference",
    description:
      "Propose remembering a lasting user preference or restriction, in one short sentence in English (e.g. 'Avoids palm oil'). The user must confirm it in the app before it is saved.",
    input_schema: {
      type: "object",
      properties: { text: { type: "string", maxLength: 120 } },
      required: ["text"],
    },
  },
];

const tools: ToolDef[] = toolSpecs.map((t) => ({
  type: "function",
  function: {
    name: t.name,
    description: t.description,
    parameters: t.input_schema,
  },
}));

function brief(p: CatalogProduct) {
  return {
    id: p.id,
    name: p.name,
    brand: p.brand,
    category: p.group,
    kind: p.kind,
    score: p.nqss?.score ?? null,
    scoreStatus: p.nqss
      ? p.nqss.status === "complete"
        ? "complete"
        : "estimated"
      : "not a food",
    band: p.nqss?.band ?? null,
    halal: p.halal.badge,
    child: p.child.badge,
  };
}

function detail(p: CatalogProduct, health?: ServerHealth | null) {
  if (p.kind !== "food") {
    return {
      ...brief(p),
      // Notes only where the record raises a concern, to keep the answer prompt small.
      ingredients: p.careIngredients?.map((i) => ({
        name: i.name,
        purpose: i.purpose,
        concern: i.concern,
        ...(i.concern && i.concern !== "low" ? { notes: i.notes } : {}),
      })),
      safety: p.care?.safetyInformation ?? null,
      assessment: p.care?.assessment ?? null,
      type: p.care?.type ?? null,
      description: p.care?.description ?? null,
    };
  }
  const values = Object.fromEntries(
    Object.entries(p.nutrition?.values ?? {})
      .filter(([, v]) => v !== null)
      .map(([k, v]) => [
        k,
        `${v!.operator === "<" ? "<" : ""}${v!.value}${v!.provenance === "estimated" ? " (estimated)" : ""}`,
      ]),
  );
  return {
    ...brief(p),
    basis: p.nutrition?.basis,
    nutrients: values,
    notDeclared: Object.entries(p.nutrition?.values ?? {})
      .filter(([, v]) => v === null)
      .map(([k]) => k),
    scoreComponents: p.nqss?.components.map((c) => ({
      component: c.key,
      points: c.points,
      max: c.max,
    })),
    nutrientScoreBeforeIngredients: p.nqss?.nutrientScore ?? null,
    ingredientQuality: p.nqss?.ingredientQuality
      ? `${p.nqss.ingredientQuality.points}/10 (score multiplied by ${p.nqss.ingredientFactor?.toFixed(2)})`
      : null,
    additiveConcerns: (p.nqss?.ingredientQuality?.findings ?? [])
      .filter((f) => f.points > 0)
      .slice(0, 6)
      .map((f) => `${f.name}${f.code ? ` (${f.code})` : ""}: ${f.reason}`),
    scoreCeiling: p.nqss?.flags.includes("ceiling_applied") ? p.nqss.ceiling?.reasons : null,
    levels: levels(p),
    perPack: perPack(p),
    profileNotes: profileNotes(p, health),
    childNote: p.child.note,
    ingredients: p.ingredientsText,
    netQuantity: p.netQuantity,
  };
}

type ToolCtx = {
  db: Db;
  userId: string;
  modes: Modes;
  health?: ServerHealth | null;
  proposed: string[];
  /** Every product a tool returned this turn, in order; the source of product cards. */
  touched?: Map<string, CatalogProduct>;
  /** Products returned by get_alternatives or compare_products: shown even if not named. */
  featured?: Set<string>;
};

const touch = (ctx: ToolCtx, ps: CatalogProduct[], featured = false) => {
  const touched = (ctx.touched ??= new Map());
  const feat = (ctx.featured ??= new Set());
  for (const p of ps) {
    if (!touched.has(p.id)) touched.set(p.id, p);
    if (featured) feat.add(p.id);
  }
};

const ToolInputs = {
  search_products: z.object({ query: z.string().max(100) }),
  rank_products: z.object({
    sortBy: z.enum(Object.keys(RANK_FIELDS) as [RankField, ...RankField[]]),
    order: z.enum(["asc", "desc"]).optional(),
    aisle: z.string().max(40).optional(),
    limit: z.number().int().min(1).max(10).optional(),
  }),
  get_product: z.object({ id: z.string().max(80) }),
  get_alternatives: z.object({ id: z.string().max(80) }),
  compare_products: z.object({
    ids: z.array(z.string().max(80)).min(2).max(4),
  }),
  search_past_conversations: z.object({ query: z.string().max(200) }),
  propose_preference: z.object({ text: z.string().min(3).max(120) }),
};

export async function runTool(
  ctx: ToolCtx,
  name: string,
  input: unknown,
): Promise<string> {
  const schema = ToolInputs[name as keyof typeof ToolInputs];
  if (!schema) return JSON.stringify({ error: `Unknown tool ${name}` });
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return JSON.stringify({
      error: "Invalid input",
      issues: parsed.error.issues.map((i) => i.message),
    });
  const a = parsed.data as Record<string, unknown>;

  switch (name) {
    case "search_products": {
      const found = searchProducts(String(a.query), { limit: 8 });
      touch(ctx, found);
      return JSON.stringify(
        found.length
          ? found.map(brief)
          : { result: "No matching products in the NutriScan catalog." },
      );
    }
    case "rank_products": {
      const r = a as z.infer<typeof ToolInputs.rank_products>;
      const ranked = rankProducts({ ...r, modes: ctx.modes });
      touch(ctx, ranked.map((x) => x.p), true);
      const field = RANK_FIELDS[r.sortBy];
      return JSON.stringify(
        ranked.length
          ? ranked.map(({ p, v }) => ({
              ...brief(p),
              [r.sortBy]: field ? `${v} ${field.endsWith("_mg") ? "mg" : field.endsWith("kcal") ? "kcal" : "g"} per ${p.nutrition?.basis === "per_100ml" ? "100 ml" : "100 g"}` : r.sortBy === "fewest_additives" ? `ingredient quality ${v}/10` : v,
              ...(r.sortBy === "fewest_additives"
                ? { additiveConcerns: (p.nqss?.ingredientQuality?.findings ?? []).filter((f) => f.points > 0).map((f) => f.name) }
                : {}),
              perPack: perPack(p),
              profileNotes: profileNotes(p, ctx.health),
            }))
          : { result: "No food products match. Check the aisle name against the catalog list." },
      );
    }
    case "get_product": {
      const p = getProduct(String(a.id));
      if (p) touch(ctx, [p], true);
      return JSON.stringify(
        p
          ? detail(p, ctx.health)
          : { error: "No product with that id. Use search_products." },
      );
    }
    case "get_alternatives": {
      const alts = betterAlternatives(String(a.id), ctx.modes);
      touch(ctx, alts.slice(0, 3), true);
      return JSON.stringify(
        alts.length
          ? alts.map((p) => ({ ...brief(p), levels: levels(p), profileNotes: profileNotes(p, ctx.health) }))
          : {
              result:
                "No higher-scoring product in the same category matches the user's modes.",
            },
      );
    }
    case "compare_products": {
      const ps = (a.ids as string[])
        .map((id) => getProduct(id))
        .filter((p): p is CatalogProduct => Boolean(p));
      touch(ctx, ps, true);
      return JSON.stringify(
        ps.map((p) => ({
          ...detail(p, ctx.health),
          passesUserModes: passesModes(p, ctx.modes),
        })),
      );
    }
    case "search_past_conversations": {
      const rows = await ctx.db
        .select({
          summary: nouriConversations.summary,
          updatedAt: nouriConversations.updatedAt,
        })
        .from(nouriConversations)
        .where(
          and(
            eq(nouriConversations.userId, ctx.userId),
            sql`to_tsvector('simple', coalesce(${nouriConversations.summary}, '')) @@ plainto_tsquery('simple', ${String(a.query)})`,
          ),
        )
        .orderBy(desc(nouriConversations.updatedAt))
        .limit(3);
      return JSON.stringify(
        rows.length
          ? rows.map((r) => ({
              when: r.updatedAt.toISOString().slice(0, 10),
              summary: r.summary,
            }))
          : { result: "Nothing relevant found." },
      );
    }
    case "propose_preference": {
      const text = String(a.text).trim();
      if (ctx.proposed.length < 2) {
        await ctx.db
          .insert(userMemories)
          .values({ userId: ctx.userId, text, status: "proposed" });
        ctx.proposed.push(text);
      }
      return JSON.stringify({
        result: "Proposed. The app will ask the user to confirm.",
      });
    }
  }
  return JSON.stringify({ error: "Unhandled tool" });
}

async function userContext(db: Db, userId: string) {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  const memories = await db
    .select({ text: userMemories.text })
    .from(userMemories)
    .where(
      and(
        eq(userMemories.userId, userId),
        eq(userMemories.status, "confirmed"),
      ),
    )
    .limit(20);
  const modes = (profile?.modes ?? {}) as Modes;
  const context = [
    `User language: ${profile?.language === "bn" ? "Bangla" : "English"}.`,
    `Active modes: Halal ${modes.halalMode ? "on" : "off"}, Child Safe ${modes.childSafeMode ? "on" : "off"}.`,
    `Health profile (from the app, may be empty): ${JSON.stringify(profile?.health ?? {})}`,
    `Goals: ${JSON.stringify(profile?.goals ?? {})}`,
    `Confirmed preferences: ${memories.length ? memories.map((m) => `- ${m.text}`).join("\n") : "none"}`,
  ].join("\n");
  return { context, modes, health: (profile?.health ?? null) as ServerHealth | null };
}

export type NouriReply = {
  conversationId: string;
  text: string;
  /** Catalog ids to show as product cards under the answer, most relevant first. */
  products: string[];
  /** Short follow-up questions the user can tap. */
  followups: string[];
  proposedPreferences: string[];
  model: string;
};

/** Events sent to a streaming client. */
export type NouriEvent =
  | { type: "status"; label: string }
  | { type: "delta"; text: string }
  /** The text streamed so far was preamble before a tool call: clear it. */
  | { type: "reset" };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]+/g, " ").trim();

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A product name with and without the brand prefix, for matching the answer text. */
function nameForms(p: CatalogProduct): string[] {
  const full = norm(p.name);
  const noBrand = norm(p.name.replace(new RegExp(`^${escapeRe(p.brand)}\\s+`, "i"), ""));
  // A short form must still identify the product: "Hot Chanachur" yes, "Chanachur" no.
  const forms = [full];
  if (noBrand !== full && noBrand.split(" ").length >= 2) forms.push(noBrand);
  return forms;
}

/**
 * Products the answer is about, in the order it mentions them. The answer writes product
 * names in bold, so bold spans are matched first; then plain mentions; then, if the text
 * names nothing, the products the tools featured.
 */
export function pickProductCards(text: string, touched: Map<string, CatalogProduct>, featured: Set<string>): string[] {
  const found: { id: string; at: number }[] = [];
  const bolds = [...text.matchAll(/\*\*([^*\n]{2,90})\*\*/g)].map((m) => ({ text: norm(m[1]), at: m.index ?? 0 }));
  const hay = ` ${norm(text)} `;
  for (const p of touched.values()) {
    const forms = nameForms(p);
    const bold = bolds.find((b) => forms.some((f) => b.text === f || (f.length >= 4 && b.text.endsWith(f)) || (b.text.length >= 6 && f.endsWith(b.text) && b.text.includes(" "))));
    if (bold) {
      found.push({ id: p.id, at: bold.at });
      continue;
    }
    const at = forms.filter((f) => f.includes(" ") || f.length >= 6).map((f) => hay.indexOf(` ${f} `)).find((i) => i >= 0);
    if (at !== undefined) found.push({ id: p.id, at: text.length + at });
  }
  found.sort((x, y) => x.at - y.at);
  const ids = found.map((n) => n.id);
  if (ids.length === 0) for (const id of featured) ids.push(id);
  return [...new Set(ids)].slice(0, 4);
}

/** "Mr. Noodles Egg Noodles Masala Flavor" -> "Egg Noodles Masala": short enough for a chip. */
const shortName = (p: CatalogProduct) => {
  const base = p.name.replace(new RegExp(`^${escapeRe(p.brand)}\\s+`, "i"), "").replace(/\s*\(.*\)$/, "") || p.name;
  const words = base.split(/\s+/);
  let out = "";
  for (const w of words) {
    if ((out + " " + w).trim().length > 22) break;
    out = (out + " " + w).trim();
  }
  return out || words[0];
};

/** Deterministic follow-ups from what the answer covered, so no extra model call is needed. */
export function followupsFor(cardIds: string[], bn: boolean): string[] {
  const ps = cardIds.map((id) => getProduct(id)).filter((p): p is CatalogProduct => Boolean(p));
  const out: string[] = [];
  const [a, b] = ps;
  if (a && b) out.push(bn ? `${shortName(a)} আর ${shortName(b)} তুলনা করো` : `Compare ${shortName(a)} and ${shortName(b)}`);
  if (a?.kind === "food") {
    out.push(bn ? `${shortName(a)}-এর চেয়ে ভালো বিকল্প কী?` : `Better options than ${shortName(a)}?`);
    const iq = a.nqss?.ingredientQuality;
    if (iq && iq.points < 8) out.push(bn ? `${shortName(a)}-এর অ্যাডিটিভগুলো কী?` : `What additives are in ${shortName(a)}?`);
    else out.push(bn ? `${shortName(a)} কি শিশুদের জন্য ঠিক আছে?` : `Is ${shortName(a)} OK for children?`);
  } else if (a) {
    out.push(bn ? `${shortName(a)}-এর কোন উপাদানে সতর্ক থাকব?` : `Which ingredients in ${shortName(a)} need care?`);
  }
  if (out.length === 0) {
    out.push(
      ...(bn
        ? ["কম চিনির পানীয় কোনগুলো?", "কোন চানাচুরে লবণ কম?", "প্রিজারভেটিভ কি ক্ষতিকর?"]
        : ["Which drinks have the least sugar?", "Which chanachur is lowest in salt?", "Are preservatives harmful?"]),
    );
  }
  return out.slice(0, 3);
}

function statusFor(name: string, args: Record<string, unknown>, bn: boolean): string {
  const p = typeof args.id === "string" ? getProduct(args.id) : undefined;
  switch (name) {
    case "search_products":
      return bn ? `ক্যাটালগে খুঁজছি: "${String(args.query ?? "")}"` : `Searching the catalog for "${String(args.query ?? "")}"`;
    case "rank_products": {
      const what = String(args.sortBy ?? "score").replace("_", " ");
      const aisle = typeof args.aisle === "string" && !args.aisle.startsWith("all_") ? args.aisle.replace(/-/g, " ").toLowerCase() : bn ? "সব পণ্য" : "all products";
      return bn ? `${aisle}: ${what} অনুযায়ী সাজাচ্ছি` : `Ranking ${aisle} by ${what}`;
    }
    case "get_product":
      return bn ? `${p?.name ?? "পণ্য"}-এর লেবেল পড়ছি` : `Reading the label of ${p?.name ?? "the product"}`;
    case "get_alternatives":
      return bn ? "ভালো বিকল্প খুঁজছি" : `Finding better options${p ? ` than ${p.name}` : ""}`;
    case "compare_products":
      return bn ? "পণ্যগুলো তুলনা করছি" : "Comparing the products";
    case "search_past_conversations":
      return bn ? "আগের কথোপকথন দেখছি" : "Checking earlier conversations";
    default:
      return bn ? "ভাবছি" : "Thinking";
  }
}

export async function chat(
  db: Db,
  userId: string,
  input: {
    conversationId?: string;
    message: string;
    deep: boolean;
    productId?: string;
  },
  emit?: (e: NouriEvent) => void,
): Promise<NouriReply> {
  await assertBudget(db);
  const tier = input.deep ? "deep" : "chat";

  let conversationId = input.conversationId;
  if (conversationId) {
    const [c] = await db
      .select()
      .from(nouriConversations)
      .where(
        and(
          eq(nouriConversations.id, conversationId),
          eq(nouriConversations.userId, userId),
        ),
      );
    if (!c) conversationId = undefined;
  }
  if (!conversationId) {
    const [c] = await db
      .insert(nouriConversations)
      .values({ userId, title: input.message.slice(0, 60) })
      .returning();
    conversationId = c.id;
  }

  const previous = await db
    .select()
    .from(nouriMessages)
    .where(eq(nouriMessages.conversationId, conversationId))
    .orderBy(desc(nouriMessages.id))
    .limit(HISTORY_MESSAGES);
  const history: ChatMessage[] = previous
    .reverse()
    .map((m) =>
      m.role === "user"
        ? { role: "user" as const, content: m.text }
        : { role: "assistant" as const, content: m.text },
    );
  while (history.length && history[0].role !== "user") history.shift();

  const { context, modes, health } = await userContext(db, userId);
  const bn = /User language: Bangla/.test(context) || /[\u0980-\u09ff]/.test(input.message);
  const productHint =
    input.productId && getProduct(input.productId)
      ? `\n\n(The user is looking at product id "${input.productId}".)`
      : "";
  const messages: ChatMessage[] = [
    // Stable instructions first so providers that cache prefixes can reuse them.
    { role: "system", content: `${SYSTEM}\n\nAbout this user:\n${context}` },
    ...history,
    { role: "user", content: input.message + productHint },
  ];

  const ctx: ToolCtx = { db, userId, modes, health, proposed: [], touched: new Map(), featured: new Set() };
  if (input.productId) {
    const viewed = getProduct(input.productId);
    if (viewed) touch(ctx, [viewed]);
  }
  let finalText = "";
  let model = "";
  let retriedEmpty = false;
  let modelFollowups: string[] = [];

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    // On the last round, withhold tools so the model must answer in text.
    if (round === MAX_TOOL_ROUNDS)
      messages.push({ role: "system", content: "No more tool calls. Answer now from the tool results above." });
    const body = {
      messages,
      tools: round < MAX_TOOL_ROUNDS ? tools : undefined,
      // Free reasoning models spend part of this on thinking; too low cuts answers mid-sentence.
      max_tokens: input.deep ? 4000 : 3000,
      temperature: 0.3,
    };
    let streamed = false;
    const response = emit
      ? await completeStream(tier, body, (t) => {
          streamed = true;
          emit({ type: "delta", text: t });
        })
      : await complete(tier, body);
    await recordUsage(db, userId, "nouri", response);
    model = response.model;
    const choice = response.choices[0];
    const msg = choice.message;
    const calls = msg.tool_calls ?? [];
    if (choice.finish_reason === "length") console.warn(`[nouri] answer hit max_tokens on ${response.model}`);

    if (calls.length > 0 && streamed) emit?.({ type: "reset" });
    // Free reasoning models sometimes finish with thinking only and no text: ask once more.
    if (calls.length === 0 && !splitFollowups(msg.content ?? "").body.trim() && !retriedEmpty && round < MAX_TOOL_ROUNDS) {
      retriedEmpty = true;
      if (streamed) emit?.({ type: "reset" });
      emit?.({ type: "status", label: bn ? "উত্তর লিখছি" : "Writing the answer" });
      continue;
    }
    if (calls.length === 0) {
      const split = splitFollowups(msg.content ?? "");
      finalText = split.body.trim() || (bn ? "দুঃখিত, এর উত্তর দিতে পারিনি। অন্যভাবে জিজ্ঞেস করে দেখুন।" : "Sorry, I could not answer that. Please try asking another way.");
      modelFollowups = split.followups;
      break;
    }
    messages.push({
      role: "assistant",
      content: msg.content ?? null,
      tool_calls: calls,
    });
    for (const call of calls) {
      let args: unknown = {};
      try {
        args = JSON.parse(call.function.arguments || "{}");
      } catch {
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({ error: "Arguments were not valid JSON." }),
        });
        continue;
      }
      emit?.({ type: "status", label: statusFor(call.function.name, (args ?? {}) as Record<string, unknown>, bn) });
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: await runTool(ctx, call.function.name, args),
      });
    }
  }

  const products = pickProductCards(finalText, ctx.touched ?? new Map(), ctx.featured ?? new Set());
  const followups = modelFollowups.length >= 2 ? modelFollowups : followupsFor(products, bn);
  await db.insert(nouriMessages).values([
    { conversationId, role: "user", text: input.message },
    { conversationId, role: "assistant", text: finalText, data: { products, followups } },
  ]);
  await db
    .update(nouriConversations)
    .set({ updatedAt: new Date() })
    .where(eq(nouriConversations.id, conversationId));
  // One row per user message: this is what the daily limit counts.
  await db
    .insert(aiUsage)
    .values({ userId, feature: "nouri_message", model: tier, costUsd: "0" });

  // Refresh the conversation summary every 3 exchanges, in the background.
  const count = previous.length + 2;
  if (count % 6 === 0)
    void summarise(db, userId, conversationId).catch(() => {});

  return {
    conversationId,
    text: finalText,
    products,
    followups,
    proposedPreferences: ctx.proposed,
    model,
  };
}

export async function summarise(
  db: Db,
  userId: string,
  conversationId: string,
) {
  await assertBudget(db);
  const rows = await db
    .select()
    .from(nouriMessages)
    .where(eq(nouriMessages.conversationId, conversationId))
    .orderBy(nouriMessages.id)
    .limit(60);
  if (rows.length < 2) return;
  const transcript = rows
    .map((r) => `${r.role === "user" ? "User" : "Nouri"}: ${r.text}`)
    .join("\n")
    .slice(-12_000);
  const res = await complete("chat", {
    max_tokens: 250,
    temperature: 0,
    messages: [
      {
        role: "system",
        content:
          "Summarise this nutrition-assistant conversation in at most 3 short English sentences for later recall: products discussed, the user's concerns, and conclusions. No greetings.",
      },
      { role: "user", content: transcript },
    ],
  });
  await recordUsage(db, userId, "summary", res);
  const summary = (res.choices[0].message.content ?? "").trim();
  if (summary)
    await db
      .update(nouriConversations)
      .set({ summary })
      .where(eq(nouriConversations.id, conversationId));
}

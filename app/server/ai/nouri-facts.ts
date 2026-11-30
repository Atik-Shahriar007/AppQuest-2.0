/**
 * Facts Nouri can state without doing arithmetic: per-pack amounts, traffic-light levels and
 * notes that match a product against the user's health profile. All deterministic, so the
 * model quotes numbers instead of computing them (free and small models get maths wrong).
 */
import type { CatalogProduct, NutrientField } from "../../shared/catalog/types";
import { allProducts, passesModes, type Modes } from "../catalog";

/** The profile as the app stores it on the server (lib/server-sync.tsx). */
export type ServerHealth = {
  conditions?: string[];
  dietaryRestrictions?: string[];
  allergies?: string[];
  intolerances?: string[];
  avoidFoods?: string[];
};

const num = (p: CatalogProduct, f: NutrientField): number | null => {
  const v = p.nutrition?.values[f];
  if (!v || v.operator === "<") return v?.operator === "<" ? 0 : null;
  return Number(v.value);
};

/** Pack size in g or ml, from text like "250 ml", "1L", "140g (4 x 35g servings)". */
export function packSize(
  p: CatalogProduct,
): { amount: number; unit: "g" | "ml" } | null {
  const text = p.netQuantity ?? "";
  // A number with a unit wins: in "8 pack (8 x 62g)" the pack is 62 g, not 8.
  const m = /(\d+(?:\.\d+)?)\s*(kg|g|ml|l)\b/i.exec(text) ?? /(\d+(?:\.\d+)?)()/.exec(text);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = (
    m[2] || (p.nutrition?.basis === "per_100ml" ? "ml" : "g")
  ).toLowerCase();
  if (unit === "kg") return { amount: n * 1000, unit: "g" };
  if (unit === "l") return { amount: n * 1000, unit: "ml" };
  return { amount: n, unit: unit === "ml" ? "ml" : "g" };
}

const round = (n: number) =>
  n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;

/** Key nutrients for the whole pack, e.g. { sugar_g: 26, ... }. Null when the size is unknown. */
export function perPack(p: CatalogProduct) {
  const size = packSize(p);
  if (!size || p.kind !== "food" || !p.nutrition) return null;
  const k = size.amount / 100;
  const out: Record<string, number | string> = {
    pack: `${size.amount} ${size.unit}`,
  };
  const fields: [string, NutrientField][] = [
    ["energy_kcal", "energy_kcal"],
    ["sugar_g", "total_sugar_g"],
    ["free_sugar_g", "free_sugar_g"],
    ["sodium_mg", "sodium_mg"],
    ["saturated_fat_g", "saturated_fat_g"],
    ["protein_g", "protein_g"],
  ];
  for (const [label, f] of fields) {
    const v = num(p, f);
    if (v !== null) out[label] = round(v * k);
  }
  const sugar = num(p, "free_sugar_g") ?? num(p, "total_sugar_g");
  if (sugar !== null && sugar > 0) out.sugar_teaspoons = round((sugar * k) / 4);
  return out;
}

type Level = "low" | "medium" | "high";

/** UK FSA front-of-pack thresholds per 100 g (drinks per 100 ml use half for sugar, salt and fats). */
export function levels(
  p: CatalogProduct,
): Partial<Record<"sugar" | "salt" | "fat" | "saturatedFat", Level>> | null {
  if (p.kind !== "food" || !p.nutrition) return null;
  const drink = p.nutrition.basis === "per_100ml";
  const band = (
    v: number | null,
    low: number,
    high: number,
  ): Level | undefined =>
    v === null ? undefined : v > high ? "high" : v > low ? "medium" : "low";
  const d = drink ? 0.5 : 1;
  const sugar = num(p, "free_sugar_g") ?? num(p, "total_sugar_g");
  const sodium = num(p, "sodium_mg");
  return Object.fromEntries(
    Object.entries({
      sugar: band(sugar, 5 * d, 22.5 * d),
      salt: band(
        sodium === null ? null : (sodium * 2.5) / 1000,
        0.3 * d,
        1.5 * d,
      ),
      fat: band(num(p, "total_fat_g"), 3 * d, 17.5 * d),
      saturatedFat: band(num(p, "saturated_fat_g"), 1.5 * d, 5 * d),
    }).filter(([, v]) => v),
  );
}

const ALLERGEN_WORDS: Record<string, RegExp> = {
  peanuts: /peanut|groundnut|চিনাবাদাম/i,
  "tree-nuts": /almond|cashew|hazelnut|walnut|pistachio|tree nut/i,
  "milk-dairy": /milk|whey|casein|butter|cheese|cream|lactose|ghee|curd|dairy/i,
  eggs: /\begg/i,
  "wheat-gluten": /wheat|flour|maida|atta|semolina|gluten|barley|\brye\b/i,
  soy: /\bsoy|soya/i,
  fish: /\bfish/i,
  shellfish: /shrimp|prawn|crab|lobster|shellfish/i,
};
const INTOLERANCE_WORDS: Record<string, RegExp> = {
  lactose: ALLERGEN_WORDS["milk-dairy"],
  gluten: ALLERGEN_WORDS["wheat-gluten"],
};
const MEAT = /gelatin|chicken|beef|mutton|pork|\bmeat|fish|anchov|lard/i;

/** Short notes on how this product meets the user's profile. Empty when nothing applies. */
export function profileNotes(
  p: CatalogProduct,
  h: ServerHealth | null | undefined,
): string[] {
  if (!h || p.kind !== "food") return [];
  const notes: string[] = [];
  const has = (list: string[] | undefined, v: string) =>
    (list ?? []).includes(v);
  const lv = levels(p) ?? {};
  const pack = perPack(p);
  const text = `${p.ingredientsText} ${p.name}`;
  const sweetener = p.nqss?.ingredientQuality?.flags.includes(
    "contains_non_sugar_sweetener",
  );

  if (has(h.conditions, "diabetes")) {
    if (lv.sugar === "high" || lv.sugar === "medium")
      notes.push(
        `Diabetes: ${lv.sugar} in sugar${pack?.sugar_g !== undefined ? `, ${pack.sugar_g} g per ${pack.pack} pack` : ""}`,
      );
    else if (lv.sugar === "low") notes.push("Diabetes: low in sugar");
    if (sweetener)
      notes.push("Diabetes: sugar-free but uses non-sugar sweeteners");
  }
  if (
    ["high-blood-pressure", "kidney-disease", "heart-disease"].some((c) =>
      has(h.conditions, c),
    ) &&
    lv.salt &&
    lv.salt !== "low"
  )
    notes.push(
      `Blood pressure, heart or kidney: ${lv.salt} in salt${pack?.sodium_mg !== undefined ? `, ${pack.sodium_mg} mg sodium per pack` : ""}`,
    );
  if (["heart-disease", "high-cholesterol"].some((c) => has(h.conditions, c))) {
    if (lv.saturatedFat === "high")
      notes.push("Heart or cholesterol: high in saturated fat");
    if (p.nqss?.ingredientQuality?.flags.includes("contains_hydrogenated_fat"))
      notes.push(
        "Heart or cholesterol: lists hydrogenated fat, a trans fat source",
      );
  }
  if (
    has(h.conditions, "obesity") &&
    ((num(p, "energy_kcal") ?? 0) > 400 || lv.sugar === "high")
  )
    notes.push(
      `Weight: energy dense${pack?.energy_kcal !== undefined ? `, ${pack.energy_kcal} kcal per pack` : ""}`,
    );
  for (const a of h.allergies ?? []) {
    const re = ALLERGEN_WORDS[a];
    if (re?.test(text))
      notes.push(
        `Allergy warning: ingredients mention ${a.replace("-", " or ")}`,
      );
  }
  for (const i of h.intolerances ?? []) {
    const re = INTOLERANCE_WORDS[i];
    if (re?.test(text)) notes.push(`Intolerance: contains ${i} sources`);
  }
  if (
    (has(h.dietaryRestrictions, "vegetarian") ||
      has(h.dietaryRestrictions, "vegan")) &&
    MEAT.test(text)
  )
    notes.push("Vegetarian: ingredients mention an animal product");
  if (
    has(h.dietaryRestrictions, "vegan") &&
    ALLERGEN_WORDS["milk-dairy"].test(text)
  )
    notes.push("Vegan: contains dairy");
  for (const word of h.avoidFoods ?? []) {
    if (
      word.trim().length >= 3 &&
      text.toLowerCase().includes(word.trim().toLowerCase())
    )
      notes.push(`Contains ${word.trim()}, which the user avoids`);
  }
  return notes;
}

export const RANK_FIELDS = {
  score: null,
  protein: "protein_g",
  fibre: "fibre_g",
  sugar: "total_sugar_g",
  sodium: "sodium_mg",
  saturated_fat: "saturated_fat_g",
  energy: "energy_kcal",
  /** Ingredient Quality points (10 = no additive concerns). */
  fewest_additives: null,
} as const satisfies Record<string, NutrientField | null>;
export type RankField = keyof typeof RANK_FIELDS;

/** "Which X has the most/least Y": one call instead of many searches. Food only. */
export function rankProducts(opts: {
  aisle?: string;
  sortBy: RankField;
  order?: "asc" | "desc";
  limit?: number;
  modes: Modes;
}) {
  const field = RANK_FIELDS[opts.sortBy];
  const order =
    opts.order ??
    (["score", "protein", "fibre", "fewest_additives"].includes(opts.sortBy)
      ? "desc"
      : "asc");
  const aisle = opts.aisle?.toLowerCase();
  const value = (p: CatalogProduct) =>
    field
      ? num(p, field)
      : opts.sortBy === "fewest_additives"
        ? (p.nqss?.ingredientQuality?.points ?? null)
        : (p.nqss?.score ?? null);
  return allProducts()
    .filter((p) => p.kind === "food" && passesModes(p, opts.modes))
    .filter((p) =>
      !aisle || aisle === "all_food"
        ? true
        : aisle === "all_drinks"
          ? p.nutrition?.basis === "per_100ml"
          : p.group.toLowerCase() === aisle,
    )
    .map((p) => ({ p, v: value(p) }))
    .filter((x): x is { p: CatalogProduct; v: number } => x.v !== null)
    .sort((a, b) => (order === "desc" ? b.v - a.v : a.v - b.v))
    .slice(0, Math.min(opts.limit ?? 6, 10));
}

/** One line per aisle for the system prompt, e.g. "Juice (6 drinks)". */
export function catalogOverview(): string {
  const m = new Map<string, { kind: string; n: number; drink: boolean }>();
  for (const p of allProducts()) {
    const g = m.get(p.group) ?? {
      kind: p.kind,
      n: 0,
      drink: p.nutrition?.basis === "per_100ml",
    };
    g.n++;
    m.set(p.group, g);
  }
  const food = [...m]
    .filter(([, g]) => g.kind === "food")
    .map(([name, g]) => `${name} (${g.n}${g.drink ? " drinks" : ""})`);
  const care = [...m]
    .filter(([, g]) => g.kind !== "food")
    .map(([name, g]) => `${name} (${g.n})`);
  return `Food aisles: ${food.join(", ")}. Personal and home care: ${care.join(", ")}. ${allProducts().length} products in total. Anything else (rice, fruit, plain water, tea, cooking oil, medicine) is not in the catalog.`;
}

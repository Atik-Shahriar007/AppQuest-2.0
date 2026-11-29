/**
 * Products added by users. A submission is turned into a catalog product with the same build
 * and scoring code as the product database, so its score means the same thing. It reaches the
 * global catalog only after a team member approves it; until then only the submitter sees it.
 */
import { buildProduct, foodGroups, splitIngredients } from "./build";
import type { CatalogProduct, NutrientField, ProductKind } from "./types";

/** Label values as typed or read from the photo: "12", "<0.5", 3.4 or null. */
export type LabelValues = Partial<Record<NutrientField, string | number | null>>;

/** What a submission carries, after the user (and maybe a reviewer) checked it. */
export type ContributionData = {
  kind: ProductKind;
  /** Aisle, e.g. "Juice". Food only; decides the scoring rules and per 100 g or ml. */
  group: string;
  ingredients: string;
  values: LabelValues;
  netQuantity?: string | null;
  fromOcr?: boolean;
};

export type CommunityStatus = "approved" | "pending";

export const NUTRIENT_FIELDS: NutrientField[] = [
  "energy_kcal",
  "total_fat_g",
  "saturated_fat_g",
  "trans_fat_g",
  "cholesterol_mg",
  "sodium_mg",
  "total_carbohydrate_g",
  "total_sugar_g",
  "added_sugar_g",
  "fibre_g",
  "protein_g",
];

const KIND_DIR: Record<ProductKind, string> = {
  food: "food",
  personal_care: "personal-care",
  home_care: "home-care",
};

/** Stable id that can never clash with a product-database id. */
export const communityId = (barcode: string) => `community-${barcode}`;

export function isKnownGroup(group: string): boolean {
  return foodGroups().some((g) => g.group === group);
}

/** Older submissions stored { category, nutritionPer100, ingredients }: read both shapes. */
export function dataFromPayload(payload: Record<string, unknown>): ContributionData {
  const category = payload.category as string | undefined;
  const kind: ProductKind =
    (payload.kind as ProductKind | undefined) ??
    (category === "personalCare" ? "personal_care" : category === "household" ? "home_care" : "food");
  const rawValues = (payload.values ?? payload.nutritionPer100 ?? {}) as Record<string, unknown>;
  const values: LabelValues = {};
  for (const f of NUTRIENT_FIELDS) {
    const v = rawValues[f];
    if (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) values[f] = v;
  }
  const group = typeof payload.group === "string" && isKnownGroup(payload.group) ? payload.group : "Other-Food";
  return {
    kind,
    group,
    ingredients: String(payload.ingredients ?? ""),
    values,
    netQuantity: (payload.netQuantity as string | undefined) ?? null,
    fromOcr: Boolean(payload.fromOcr),
  };
}

export function productFromContribution(c: {
  id: number;
  barcode: string;
  name: string;
  brand: string | null;
  data: ContributionData;
  status: CommunityStatus;
}): CatalogProduct {
  const { data } = c;
  const values = Object.fromEntries(
    Object.entries(data.values).filter(([, v]) => v !== null && v !== undefined && v !== ""),
  );
  const p = buildProduct(
    {
      product_name: c.name,
      brand: c.brand ?? "",
      barcode: c.barcode,
      // Care products take a list of { name } entries.
      ingredients:
        data.kind === "food" ? data.ingredients : splitIngredients(data.ingredients).map((name) => ({ name })),
      net_weight: data.netQuantity ?? undefined,
      nutrition_per_100g: values,
    },
    {
      kindDir: KIND_DIR[data.kind],
      group: data.kind === "food" ? data.group : data.kind === "personal_care" ? "Community care" : "Community home",
      imageKey: `community:${c.id}`,
      overrides: {},
    },
  );
  return {
    ...p,
    id: communityId(c.barcode),
    community: { contributionId: c.id, status: c.status, fromOcr: Boolean(data.fromOcr) },
  };
}

export type Benchmark = {
  group: string;
  /** Scored products in the same aisle, not counting this one. */
  peers: number;
  /** How many of them score lower. */
  betterThan: number;
  /** 1 = best in the aisle. */
  rank: number;
  best: { id: string; name: string; score: number } | null;
  /** Aisle average, one decimal. */
  average: number | null;
};

/** Where a score sits in its aisle, e.g. "better than 4 of 6 juices". */
export function benchmark(product: Pick<CatalogProduct, "id" | "group" | "nqss">, all: CatalogProduct[]): Benchmark | null {
  const score = product.nqss?.score;
  if (score === null || score === undefined) return null;
  const peers = all.filter((p) => p.id !== product.id && p.group === product.group && typeof p.nqss?.score === "number");
  const scores = peers.map((p) => p.nqss!.score as number);
  const best = [...peers].sort((a, b) => (b.nqss!.score as number) - (a.nqss!.score as number))[0];
  return {
    group: product.group,
    peers: peers.length,
    betterThan: scores.filter((s) => s < score).length,
    rank: scores.filter((s) => s > score).length + 1,
    best: best ? { id: best.id, name: best.name, score: best.nqss!.score as number } : null,
    average: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
  };
}

/**
 * Community products: submissions become catalog products only after a team member approves
 * them. Until then the submitter alone sees theirs, marked "pending review".
 */
import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "./db/client";
import { communityProducts, contributions } from "./db/schema";
import { allProducts, findByBarcode, findInBaseCatalog, setCommunityProducts } from "./catalog";
import {
  benchmark,
  dataFromPayload,
  productFromContribution,
  type ContributionData,
} from "../shared/catalog/community";
import type { CatalogProduct } from "../shared/catalog/types";

const OPEN = ["submitted", "in_review"];

/** Rebuild the approved community products into the live catalog. Called at start and after reviews. */
export async function loadCommunityProducts(db: Db): Promise<number> {
  const rows = await db.select().from(communityProducts);
  const built = rows.map((r) =>
    productFromContribution({
      id: r.contributionId,
      barcode: r.barcode,
      name: r.name,
      brand: r.brand,
      data: dataFromPayload(r.data),
      status: "approved",
    }),
  );
  setCommunityProducts(built);
  return built.length;
}

export type BarcodeCheck =
  | { state: "new" }
  | { state: "in_catalog"; id: string; name: string }
  | { state: "pending_mine"; contributionId: number }
  | { state: "pending_other" };

/** Before the user takes photos: is this product already known or waiting for review? */
export async function checkBarcode(db: Db, code: string, userId: string | null): Promise<BarcodeCheck> {
  const known = findByBarcode(code);
  if (known) return { state: "in_catalog", id: known.id, name: known.name };
  const open = await db
    .select({ id: contributions.id, userId: contributions.userId })
    .from(contributions)
    .where(and(eq(contributions.barcode, code), inArray(contributions.status, OPEN)));
  const mine = open.find((r) => r.userId === userId);
  if (mine) return { state: "pending_mine", contributionId: mine.id };
  if (open.length) return { state: "pending_other" };
  return { state: "new" };
}

/** The submitter's products still waiting for review, built so the app can show them. */
export async function pendingProductsFor(db: Db, userId: string): Promise<CatalogProduct[]> {
  const rows = await db
    .select()
    .from(contributions)
    .where(and(eq(contributions.userId, userId), inArray(contributions.status, OPEN)));
  return rows
    .filter((r) => !findInBaseCatalog(r.barcode))
    .map((r) =>
      productFromContribution({
        id: r.id,
        barcode: r.barcode,
        name: r.name,
        brand: r.brand,
        data: dataFromPayload(r.payload),
        status: "pending",
      }),
    );
}

export type ReviewEdits = {
  name?: string;
  brand?: string | null;
  data?: Partial<ContributionData>;
};

export class ReviewError extends Error {
  constructor(readonly code: "not_found" | "already_in_catalog" | "barcode_taken") {
    super(code);
  }
}

/**
 * Set a contribution's status. Approving (with the reviewer's corrections, if any) puts the
 * product into the global catalog; any other status takes it out again.
 */
export async function reviewContribution(
  db: Db,
  input: { id: number; status: "in_review" | "approved" | "rejected"; note?: string; edits?: ReviewEdits },
  reviewerId: string,
) {
  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(contributions).where(eq(contributions.id, input.id));
    if (!row) throw new ReviewError("not_found");
    const e = input.edits ?? {};
    const current = dataFromPayload(row.payload);
    const data: ContributionData = {
      ...current,
      ...e.data,
      values: { ...current.values, ...(e.data?.values ?? {}) },
    };
    const name = e.name?.trim() || row.name;
    const brand = e.brand === undefined ? row.brand : e.brand?.trim() || null;

    if (input.status === "approved") {
      if (findInBaseCatalog(row.barcode)) throw new ReviewError("already_in_catalog");
      const [other] = await tx.select().from(communityProducts).where(eq(communityProducts.barcode, row.barcode));
      if (other && other.contributionId !== row.id) throw new ReviewError("barcode_taken");
      const values = { contributionId: row.id, barcode: row.barcode, name, brand, data, approvedBy: reviewerId };
      if (other) await tx.update(communityProducts).set({ ...values, updatedAt: new Date() }).where(eq(communityProducts.id, other.id));
      else await tx.insert(communityProducts).values(values);
    } else {
      await tx.delete(communityProducts).where(eq(communityProducts.contributionId, row.id));
    }

    const [updated] = await tx
      .update(contributions)
      .set({
        status: input.status,
        reviewerNote: input.note ?? null,
        name,
        brand,
        payload: { ...row.payload, ...data },
        updatedAt: new Date(),
      })
      .where(eq(contributions.id, input.id))
      .returning();
    return updated;
  });
  await loadCommunityProducts(db);
  return result;
}

/** Score and aisle comparison for a submission, as the reviewer and the submitter see it. */
export function previewContribution(c: { id: number; barcode: string; name: string; brand: string | null; payload: Record<string, unknown> }) {
  const product = productFromContribution({ ...c, data: dataFromPayload(c.payload), status: "pending" });
  return {
    score: product.nqss?.score ?? null,
    band: product.nqss?.band ?? null,
    status: product.nqss?.status ?? null,
    ingredientQuality: product.nqss?.ingredientQuality?.points ?? null,
    benchmark: benchmark(product, allProducts()),
  };
}

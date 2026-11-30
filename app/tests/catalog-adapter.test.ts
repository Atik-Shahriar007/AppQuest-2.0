import { describe, expect, it, vi } from "vitest";

// React Native image requires resolve to numbers in the app; in Node they are stubbed.
vi.mock("../lib/product-images", () => ({
  productImages: new Proxy({}, { get: () => 1 }),
  placeholderImage: 1,
}));

describe("catalog adapter", async () => {
  const data = await import("../lib/nutriscan-data");

  it("serves all 140 real products with real scores", () => {
    expect(data.products).toHaveLength(140);
    const food = data.products.filter((p) => p.category === "food");
    expect(food).toHaveLength(82);
    expect(food.every((p) => typeof p.score === "number")).toBe(true);
    expect(
      data.products
        .filter((p) => p.category !== "food")
        .every((p) => p.score === undefined),
    ).toBe(true);
  });

  it("finds products by barcode, tolerating a leading zero", () => {
    expect(data.productByBarcode("8941154036281")?.id).toBe(
      "bombay-sweets-nachoz-raw-mango-tangy-tamarind",
    );
    expect(data.productByBarcode("788792870949")?.id).toBe(
      "kurkure-kurkure-spicy-chicken-flavour",
    );
  });

  it("Halal Mode keeps only halal products; Child Safe hides only not-suitable", () => {
    const halal = data.filterProductsByHalal(data.products, true);
    expect(halal.length).toBe(21);
    const childSafe = data.filterProductsByChildSafe(data.products, true);
    expect(childSafe.some((p) => p.catalog?.child.badge === "caution")).toBe(
      true,
    );
    expect(
      childSafe.some((p) => p.catalog?.child.badge === "not_suitable"),
    ).toBe(false);
  });

  it("better alternatives are same group and strictly higher scored", () => {
    const cup = data.productById("mr-noodles-pran-mr-noodles-cup-noodles")!;
    const alts = data.betterAlternatives(cup);
    expect(alts.length).toBeGreaterThan(0);
    expect(
      alts.every(
        (a) =>
          a.comparisonFamily === "Noodles" && (a.score ?? 0) > (cup.score ?? 0),
      ),
    ).toBe(true);
  });

  it("marks estimated values and never shows a missing fibre as zero", () => {
    const p = data.productById("mr-noodles-pran-mr-noodles-cup-noodles")!;
    const energy = p.nutrition!.items.find((i) => i.label.en === "Energy")!;
    expect(energy.amount.en).toContain("(est.)");
    expect(
      p.nutrition!.items.find((i) => i.label.en === "Dietary fibre")!.amount.en,
    ).toBe("Not declared");
    expect(p.gradeLabel?.en).toContain("(estimated)");
  });
});

describe("community products in the app", async () => {
  const { toProduct, catalogProducts } = await import("../lib/catalog-adapter");
  const data = await import("../lib/nutriscan-data");
  const { productFromContribution } = await import("../shared/catalog/community");
  const make = (barcode: string, status: "approved" | "pending") =>
    productFromContribution({
      id: 42,
      barcode,
      name: "Test Guava Drink",
      brand: "Test Foods",
      status,
      data: { kind: "food", group: "Juice", ingredients: "Water, sugar, guava", values: { total_sugar_g: "12", sodium_mg: "10", energy_kcal: "50" } },
    });

  it("uses the API photo for approved products and marks the status", () => {
    const approved = toProduct(make("8941100000017", "approved"), { apiBase: "http://api.test" });
    expect(approved.community).toBe("approved");
    expect(approved.image).toEqual({ uri: "http://api.test/api/community/photo/42" });
    expect(approved.score).toEqual(expect.any(Number));
    const pending = toProduct(make("8941100000024", "pending"), { apiBase: "http://api.test" });
    expect(pending.community).toBe("pending");
    expect(pending.image).not.toEqual(expect.objectContaining({ uri: expect.any(String) }));
  });

  it("adds community products to the shared list, replaces them on update and never shadows a bundled barcode", () => {
    const base = catalogProducts.length;
    const p = toProduct(make("8941100000017", "approved"));
    data.setCommunityProducts([p]);
    expect(data.products.length).toBe(base + 1);
    expect(data.productById(p.id)?.name.en).toBe("Test Guava Drink");
    expect(data.productByBarcode("8941100000017")?.id).toBe(p.id);

    const clash = toProduct({ ...make(catalogProducts[0].barcode, "approved"), id: "community-clash" });
    data.setCommunityProducts([clash]);
    expect(data.products.length).toBe(base);
    expect(data.productById(p.id)).toBeUndefined();
    data.setCommunityProducts([]);
  });
});

describe("product database records", async () => {
  const { snapshot, toProduct } = await import("../lib/catalog-adapter");
  const { packSize } = await import("../server/ai/nouri-facts");
  const care = snapshot.products.filter((p) => p.kind !== "food");

  it("covers all three categories", () => {
    const count = (kind: string) => snapshot.products.filter((p) => p.kind === kind).length;
    expect([count("food"), count("personal_care"), count("home_care")]).toEqual([82, 51, 7]);
  });

  it("gives every care product ingredients, a size and no score", () => {
    for (const p of care) {
      expect(p.careIngredients!.length, p.name).toBeGreaterThan(0);
      expect(p.netQuantity, p.name).toBeTruthy();
      expect(toProduct(p).score, p.name).toBeUndefined();
    }
  });

  it("does not treat an unknown ingredient list as a clean one", () => {
    const p = snapshot.products.find((x) => x.name === "Chocolate Digestive Biscuit" && x.brand === "Haqq's")!;
    expect(p.ingredients).toEqual([]);
    expect(p.nqss!.ingredientQuality).toBeNull();
  });

  it("reads the weight, not the pack count, from a multipack", () => {
    const p = snapshot.products.find((x) => x.name === "MAGGI 2-Minute Noodles")!;
    expect(packSize(p)).toEqual({ amount: 62, unit: "g" });
  });
});

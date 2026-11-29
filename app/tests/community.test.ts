import { describe, expect, it } from "vitest";
import snapshotJson from "../shared/catalog/catalog.snapshot.json";
import {
  benchmark,
  communityId,
  dataFromPayload,
  productFromContribution,
} from "../shared/catalog/community";
import type { CatalogProduct, CatalogSnapshot } from "../shared/catalog/types";

const catalog = (snapshotJson as unknown as CatalogSnapshot).products;

const juice = {
  id: 7,
  barcode: "8941100000017",
  name: "Test Guava Drink",
  brand: "Test Foods",
  status: "pending" as const,
  data: {
    kind: "food" as const,
    group: "Juice",
    ingredients: "Water, sugar, guava pulp (10%), citric acid (E330), sodium benzoate (E211), tartrazine (E102)",
    values: { energy_kcal: "56", total_sugar_g: "13.5", sodium_mg: "15", total_fat_g: "0", protein_g: "0" },
    netQuantity: "250 ml",
    fromOcr: true,
  },
};

describe("community products", () => {
  it("builds a scored catalog product with the same engine as the product database", () => {
    const p = productFromContribution(juice);
    expect(p.id).toBe(communityId(juice.barcode));
    expect(p.kind).toBe("food");
    expect(p.nutrition?.basis).toBe("per_100ml");
    expect(p.nqss?.score).toEqual(expect.any(Number));
    expect(p.community).toEqual({ contributionId: 7, status: "pending", fromOcr: true });
    expect(p.imageKey).toBe("community:7");
    // Tartrazine and benzoate are flagged by the Ingredient Quality component.
    const codes = p.nqss?.ingredientQuality?.findings.map((f) => f.code);
    expect(codes).toEqual(expect.arrayContaining(["E102", "E211"]));
  });

  it("scores the same values the same way as an existing catalog product", () => {
    const pran = catalog.find((p) => p.id === "pran-pranmango-fruit-drink")!;
    const values = Object.fromEntries(
      Object.entries(pran.nutrition!.values)
        .filter(([, v]) => v && v.provenance === "declared")
        .map(([k, v]) => [k, `${v!.operator === "<" ? "<" : ""}${v!.value}`]),
    );
    const copy = productFromContribution({
      ...juice,
      name: pran.name,
      data: { kind: "food", group: pran.group, ingredients: pran.ingredientsText, values, netQuantity: pran.netQuantity },
    });
    expect(copy.nqss?.score).toBeCloseTo(pran.nqss!.score!, 0);
  });

  it("files unknown aisles under Other-Food and reads the old payload shape", () => {
    const d = dataFromPayload({ category: "food", nutritionPer100: { sodium_mg: "400", bogus: 1 }, ingredients: "Rice", group: "Not-A-Group" });
    expect(d.group).toBe("Other-Food");
    expect(d.values).toEqual({ sodium_mg: "400" });
    expect(dataFromPayload({ category: "personalCare" }).kind).toBe("personal_care");
  });

  it("builds care products without a food score", () => {
    const p = productFromContribution({
      ...juice,
      data: { kind: "personal_care", group: "", ingredients: "Aqua, Sodium Laureth Sulfate, Parfum", values: {} },
    });
    expect(p.nqss).toBeNull();
    expect(p.careIngredients?.map((i) => i.name)).toEqual(["Aqua", "Sodium Laureth Sulfate", "Parfum"]);
  });

  it("benchmarks a score against its aisle", () => {
    const p = productFromContribution(juice);
    const b = benchmark(p, catalog)!;
    const peers = catalog.filter((x) => x.group === "Juice" && typeof x.nqss?.score === "number");
    expect(b.group).toBe("Juice");
    expect(b.peers).toBe(peers.length);
    expect(b.betterThan).toBe(peers.filter((x) => x.nqss!.score! < p.nqss!.score!).length);
    expect(b.rank).toBe(peers.filter((x) => x.nqss!.score! > p.nqss!.score!).length + 1);
    expect(b.best?.score).toBe(Math.max(...peers.map((x) => x.nqss!.score!)));
    expect(benchmark({ id: "x", group: "Juice", nqss: null }, catalog)).toBeNull();
  });
});

describe("server catalog with community products", async () => {
  const cat = await import("../server/catalog");
  const approved: CatalogProduct = productFromContribution({ ...juice, status: "approved" });

  it("adds approved products to lookups, search and alternatives", () => {
    const before = cat.allProducts().length;
    cat.setCommunityProducts([approved]);
    expect(cat.allProducts().length).toBe(before + 1);
    expect(cat.getProduct(approved.id)?.name).toBe("Test Guava Drink");
    expect(cat.findByBarcode(juice.barcode)?.id).toBe(approved.id);
    expect(cat.searchProducts("guava").map((p) => p.id)).toContain(approved.id);
    expect(cat.communityProducts().map((p) => p.id)).toEqual([approved.id]);
    // It is not part of the fixed database.
    expect(cat.findInBaseCatalog(juice.barcode)).toBeUndefined();
    cat.setCommunityProducts([]);
    expect(cat.getProduct(approved.id)).toBeUndefined();
    expect(cat.allProducts().length).toBe(before);
  });

  it("never lets a community record replace a product-database barcode", () => {
    const real = catalog.find((p) => p.barcode)!;
    const fake = { ...approved, id: communityId(real.barcode), barcode: real.barcode, name: "Impostor" };
    cat.setCommunityProducts([fake]);
    expect(cat.findByBarcode(real.barcode)?.id).toBe(real.id);
    expect(cat.getProduct(fake.id)).toBeUndefined();
    cat.setCommunityProducts([]);
  });
});

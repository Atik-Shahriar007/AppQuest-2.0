import { describe, expect, it } from "vitest";
import snapshot from "../shared/catalog/catalog.snapshot.json";
import type { CatalogSnapshot } from "../shared/catalog/types";
import { scoreNqss, type NqssInput, type NutrientValue } from "../shared/nqss/engine";
import { assessIngredientQuality, extractCodes } from "../shared/nqss/ingredient-quality";

const d = (value: number): NutrientValue => ({ value, operator: "=", provenance: "declared" });
const iq = (text: string) => assessIngredientQuality(text)!;

describe("ingredient quality (methodology 4.9)", () => {
  it("a simple whole-food list keeps all 10 points", () => {
    expect(iq("Cow's Milk").points).toBe(10);
    expect(iq("Chickpea Flour, Peanuts, Lentils, Vegetable Oil, Spices, Salt, Turmeric").points).toBe(10);
  });

  it("does not penalise vitamins, minerals, food acids, raising agents or plant gums", () => {
    const r = iq("Water, Orange Concentrate, Ascorbic Acid (E-300), Citric Acid (E330), Sodium Bicarbonate, Xanthan Gum (E415), Vitamin D, Calcium Carbonate");
    expect(r.points).toBe(10);
    expect(r.concernCount).toBe(0);
  });

  it("a long list of spices is not an additive load", () => {
    const r = iq("Rice, Salt, Spices (Chilli, Garlic, Onion, Cinnamon, Cardamom, Clove, Black Pepper, Bay Leaf, Cumin, Ginger, Turmeric, Nutmeg)");
    expect(r.points).toBe(10);
  });

  it("weighs additives by evidence, not by being an additive", () => {
    const sorbate = iq("Water, Sugar, Potassium Sorbate").points;
    const benzoate = iq("Water, Sugar, Sodium Benzoate").points;
    const azo = iq("Water, Sugar, Colour (E110)").points;
    const pho = iq("Flour, Partially Hydrogenated Vegetable Fat").points;
    expect(sorbate).toBeGreaterThan(benzoate);
    expect(benzoate).toBeGreaterThan(azo);
    expect(azo).toBeGreaterThan(pho);
  });

  it("non-hydrogenated oil is not hydrogenated fat", () => {
    expect(iq("Wheat Flour, Non-Hydrogenated Vegetable Oil (Palm)").points).toBe(10);
  });

  it("reads codes with E, INS and bare bracketed numbers, not percentages", () => {
    expect(extractCodes("Preservatives (202, 211), Acidity Regulators [330, 327, 331(iii)], Juice (12%)")).toEqual(
      expect.arrayContaining(["202", "211", "330", "327", "331"]),
    );
    expect(extractCodes("Chicken Meat Powder (0.07%), Juice (100%)")).toEqual([]);
    expect(extractCodes("Caramel (E-150d), INS 472e")).toEqual(["150d", "472e"]);
  });

  it("artificial sweeteners and EU warning colours are flagged", () => {
    expect(iq("Carbonated Water, Aspartame (951)").flags).toContain("contains_non_sugar_sweetener");
    expect(iq("Sugar, Tartrazine (E102)").flags).toContain("contains_eu_warning_colour");
  });

  it("many additives cost an extra point", () => {
    const r = iq("Flour, E471, E475, E477, E420, E422, E202, E281, E450, E551, Artificial Flavour");
    expect(r.complexityDeduction).toBeGreaterThan(0);
  });
});

const base = (over: Partial<NqssInput>): NqssInput => ({
  form: "solid",
  sweetenedBeverage: false,
  energyKcal: d(150),
  freeSugarG: d(2),
  sodiumMg: d(100),
  saturatedFatG: d(1),
  transFatG: d(0),
  fibreG: null,
  proteinG: d(6),
  wholeFood: { level: "B", points: 4, matched: ["oats"], provenance: "estimated" },
  ingredientQuality: null,
  ...over,
});

describe("NQSS v1.1 combination rules", () => {
  it("clean ingredients never raise a score above the nutrient score", () => {
    const plain = scoreNqss(base({}));
    const clean = scoreNqss(base({ ingredientQuality: iq("Oats, Milk") }));
    expect(clean.score).toBe(plain.score);
  });

  it("an additive-heavy recipe scores lower than the same nutrients with a clean list", () => {
    const clean = scoreNqss(base({ ingredientQuality: iq("Oats, Milk") }));
    const heavy = scoreNqss(base({ ingredientQuality: iq("Oats, Sugar, Colour (E102, E110, E129), Sodium Benzoate, TBHQ, E471, Artificial Flavour") }));
    expect(heavy.score!).toBeLessThan(clean.score!);
    expect(heavy.score!).toBeGreaterThanOrEqual(clean.score! * 0.8 - 0.1);
  });

  it("a nutrient in its worst band caps the score at 59.9 whatever the ingredients", () => {
    const r = scoreNqss(base({ sodiumMg: d(1500), ingredientQuality: iq("Lentils, Salt") }));
    expect(r.score!).toBeLessThanOrEqual(59.9);
    expect(r.ceiling?.reasons).toContain("worst_band:sodium");
  });

  it("a drink sweetened with non-sugar sweeteners cannot rate Good", () => {
    const r = scoreNqss(
      base({ form: "liquid", freeSugarG: d(0), energyKcal: d(1), proteinG: d(0), wholeFood: null, ingredientQuality: iq("Carbonated Water, Aspartame, Acesulfame K") }),
    );
    expect(r.score!).toBeLessThanOrEqual(59.9);
  });
});

describe("catalog after recalculation", () => {
  const snap = snapshot as unknown as CatalogSnapshot;
  const foods = snap.products.filter((p) => p.kind === "food");
  it("every food carries an ingredient quality result and the v1.1 version", () => {
    expect(snap.algorithmVersion).toBe("1.1.0");
    for (const p of foods) {
      expect(p.nqss!.algorithmVersion, p.name).toBe("1.1.0");
      // A record without an ingredient list gets no ingredient quality result at all.
      if (p.ingredientsText) expect(p.nqss!.ingredientQuality, p.name).not.toBeNull();
    }
  });
  it("no ingredient code in the catalog is left unclassified", () => {
    const left = foods.flatMap((p) => (p.nqss!.ingredientQuality?.unclassified ?? []).map((c) => `${p.name}: ${c}`));
    expect(left).toEqual([]);
  });
  it("plain milk outranks every sugar-sweetened drink", () => {
    const milk = foods.find((p) => p.name === "UHT Full Cream Milk")!;
    for (const p of foods.filter((x) => x.nqss!.flags.includes("sugar_sweetened_beverage"))) {
      expect(milk.nqss!.score!).toBeGreaterThan(p.nqss!.score!);
    }
  });
});

describe("methodology worked example 6.8", () => {
  const drink = (ingredients: string) =>
    scoreNqss({
      form: "liquid",
      sweetenedBeverage: true,
      energyKcal: d(50),
      freeSugarG: d(12),
      sodiumMg: d(20),
      saturatedFatG: d(0),
      transFatG: d(0),
      fibreG: null,
      proteinG: d(0),
      wholeFood: { level: "none", points: 0, matched: [], provenance: "estimated" },
      ingredientQuality: iq(ingredients),
    });
  it("orange drink with azo colours scores 46.1", () => {
    const r = drink("Water, Sugar, Orange Juice from Concentrate (12%), Citric Acid (330), Sodium Benzoate (211), Potassium Sorbate (202), Artificial Orange Flavour, Colours (110, 129)");
    expect(r.ingredientQuality!.points).toBe(3.5);
    expect(r.nutrientScore).toBe(52.9);
    expect(r.score).toBe(46.1);
  });
  it("the same drink with beta-carotene and natural flavour scores 51.4", () => {
    const r = drink("Water, Sugar, Orange Juice from Concentrate (12%), Citric Acid (330), Sodium Benzoate (211), Potassium Sorbate (202), Natural Orange Flavour, Colour (160a)");
    expect(r.ingredientQuality!.points).toBe(8.5);
    expect(r.score).toBe(51.4);
  });
});

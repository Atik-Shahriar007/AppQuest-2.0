import type { Language, NutritionItem } from "./nutriscan-data";

export const ALLERGEN_KEYWORDS = [
  "wheat",
  "gluten",
  "milk",
  "dairy",
  "egg",
  "soy",
  "peanut",
  "nut",
  "fish",
  "shellfish",
  "seasoning",
  "গম",
  "দুধ",
  "ডিম",
  "সয়া",
  "বাদাম",
  "মাছ",
];

export const POSITIVE_INGREDIENT_KEYWORDS = [
  "mango",
  "pulp",
  "puree",
  "juice",
  "tea",
  "potato",
  "chilli",
  "water",
  "oat",
  "milk",
  "আম",
  "পাল্প",
  "পিউরি",
  "জুস",
  "চা",
  "আলু",
  "মরিচ",
  "পানি",
];

export const ADDITIVE_KEYWORDS = [
  "regulator",
  "preservative",
  "color",
  "colour",
  "flavour",
  "flavor",
  "raising agent",
  "starch",
  "seasoning",
  "masala",
  "palm oil",
  "sugar",
  "নিয়ন্ত্রক",
  "সংরক্ষণ",
  "রং",
  "সিজনিং",
  "স্টার্চ",
  "ফুলানোর",
  "পাম তেল",
  "চিনি",
];

const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function formatLocalizedNumber(
  value: number,
  language: Language,
  maxDecimals = 2,
): string {
  const raw = Number(value.toFixed(maxDecimals)).toString();
  if (language === "en") return raw;
  return raw.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function gramsToTeaspoons(grams: number): number {
  return grams / 4;
}

export function formatTeaspoonCount(tsp: number, language: Language): string {
  return formatLocalizedNumber(tsp, language, 2);
}

export function parseNutritionNumber(amountEn: string): number | null {
  const match = amountEn.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseAddedSugarGrams(item: NutritionItem): number | null {
  const labelEn = item.label.en.toLowerCase();
  if (!labelEn.includes("added sugar")) return null;
  const match = item.amount.en.match(/(\d+(?:\.\d+)?)\s*g\b/i);
  if (!match) return null;
  const grams = Number(match[1]);
  return Number.isFinite(grams) ? grams : null;
}

export function parseAddedSugarTeaspoons(item: NutritionItem): number | null {
  const grams = parseAddedSugarGrams(item);
  return grams === null ? null : gramsToTeaspoons(grams);
}

export function isAllergenIngredient(nameEn: string, nameBn: string): boolean {
  const combined = `${nameEn} ${nameBn}`.toLowerCase();
  return ALLERGEN_KEYWORDS.some((kw) => combined.includes(kw));
}

export function isPositiveIngredient(nameEn: string, nameBn: string): boolean {
  const combined = `${nameEn} ${nameBn}`.toLowerCase();
  return POSITIVE_INGREDIENT_KEYWORDS.some((kw) => combined.includes(kw));
}

export function isAdditiveOrConcernIngredient(
  nameEn: string,
  nameBn: string,
): boolean {
  const combined = `${nameEn} ${nameBn}`.toLowerCase();
  return ADDITIVE_KEYWORDS.some((kw) => combined.includes(kw));
}

/** NQSS interpretation bands (methodology section 9). */
export function scoreCategoryLabel(score: number, language: Language): string {
  if (score >= 80) return language === "en" ? "Excellent" : "চমৎকার";
  if (score >= 60) return language === "en" ? "Good" : "ভালো";
  if (score >= 40) return language === "en" ? "Moderate" : "মাঝারি";
  return language === "en" ? "Low" : "কম";
}

/** Colour tone for a score on the NQSS bands: Good+ green, Moderate amber, Low clay. */
export function scoreTone(
  score: number | undefined | null,
): "green" | "amber" | "clay" {
  const v = score ?? 0;
  return v >= 60 ? "green" : v >= 40 ? "amber" : "clay";
}

/** Shelf names for the product database folders ("Classic-Buicuit" is the folder's spelling). */
export const AISLE_LABEL: Record<string, { en: string; bn: string }> = {
  Bun: { en: "Buns and bread", bn: "বান ও পাউরুটি" },
  Cake: { en: "Cakes", bn: "কেক" },
  Chanachur: { en: "Chanachur", bn: "চানাচুর" },
  Chips: { en: "Chips and puffs", bn: "চিপস" },
  "Chocolate-Biscuit": { en: "Chocolate biscuits", bn: "চকলেট বিস্কুট" },
  "Classic-Buicuit": { en: "Biscuits", bn: "বিস্কুট" },
  "Cold-Drink": { en: "Soft drinks", bn: "কোমল পানীয়" },
  Dairy: { en: "Milk drinks", bn: "দুধের পানীয়" },
  "Energy-Drink": { en: "Energy and sports drinks", bn: "এনার্জি ও স্পোর্টস ড্রিংক" },
  Juice: { en: "Juice drinks", bn: "জুস" },
  Noodles: { en: "Noodles", bn: "নুডলস" },
  "Salted Biscuit": { en: "Salted biscuits", bn: "সল্টেড বিস্কুট" },
  Soup: { en: "Soup mixes", bn: "স্যুপ মিক্স" },
};

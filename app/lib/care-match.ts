/**
 * Personal care profile -> ingredient flags for shampoo, soap, toothpaste and skin products.
 * Plain keyword rules on the INCI names, so every flag can be explained.
 */
import type { HealthProfile } from "./nutriscan-state";

export type CareFlag = { key: string; en: string; bn: string; ingredients: string[] };

type Rule = { re: RegExp; en: string; bn: string };

const SENSITIVITY_RULES: Record<string, Rule> = {
  fragrance: { re: /parfum|fragrance|perfume|limonene|linalool|citronellol|geraniol|coumarin|hexyl cinnamal/i, en: "Contains fragrance, which you marked as a sensitivity", bn: "সুগন্ধি আছে, যা আপনি সংবেদনশীল হিসেবে চিহ্নিত করেছেন" },
  sulfates: { re: /lauryl sulfate|laureth sulfate|\bsls\b|\bsles\b|lauryl sulphate|laureth sulphate/i, en: "Contains sulfates (SLS or SLES)", bn: "সালফেট (SLS বা SLES) আছে" },
  parabens: { re: /paraben/i, en: "Contains parabens", bn: "প্যারাবেন আছে" },
  "drying-alcohols": { re: /alcohol denat|denatured alcohol|\bethanol\b|isopropyl alcohol|sd alcohol/i, en: "Contains drying alcohol", bn: "শুষ্ককারী অ্যালকোহল আছে" },
  "essential-oils": { re: /essential oil|\boil of\b|tea tree|eucalyptus|peppermint oil|lavender|clove oil|menthol/i, en: "Contains essential oils", bn: "এসেনশিয়াল অয়েল আছে" },
  fluoride: { re: /fluoride|monofluorophosphate/i, en: "Contains fluoride", bn: "ফ্লোরাইড আছে" },
  lanolin: { re: /lanolin/i, en: "Contains lanolin", bn: "ল্যানোলিন আছে" },
};

/** Concerns that make an otherwise ordinary ingredient worth pointing out. */
const CONCERN_RULES: { when: (p: HealthProfile) => boolean; rule: Rule }[] = [
  {
    when: (p) => p.skinType === "sensitive" || p.skinConcerns?.some((c) => ["eczema-dermatitis", "rosacea", "psoriasis"].includes(c)),
    rule: { re: /parfum|fragrance|lauryl sulfate|laureth sulfate|methylisothiazolinone|alcohol denat/i, en: "May irritate sensitive or eczema-prone skin", bn: "সংবেদনশীল বা একজিমাপ্রবণ ত্বকে জ্বালা হতে পারে" },
  },
  {
    when: (p) => p.skinConcerns?.includes("acne-prone") || p.carePreferences?.includes("non-comedogenic"),
    rule: { re: /coconut oil|cocos nucifera|isopropyl myristate|isopropyl palmitate|cocoa butter|lanolin|hydrogenated soybean oil/i, en: "Contains oils that can clog pores", bn: "লোমকূপ বন্ধ করতে পারে এমন তেল আছে" },
  },
  {
    when: (p) => p.skinConcerns?.includes("fungal-acne"),
    rule: { re: /lauric acid|myristic acid|oleic acid|stearic acid|polysorbate|sunflower seed oil|olive oil/i, en: "Contains fatty acids or oils that can feed fungal acne", bn: "ছত্রাকজনিত ব্রণ বাড়াতে পারে এমন ফ্যাটি অ্যাসিড আছে" },
  },
  {
    when: (p) => p.oralConcerns?.includes("tooth-sensitivity") || p.oralConcerns?.includes("dry-mouth") || p.oralConcerns?.includes("bleeding-gums"),
    rule: { re: /lauryl sulfate|alcohol|hydrogen peroxide/i, en: "Can sting sensitive teeth, gums or a dry mouth", bn: "সংবেদনশীল দাঁত, মাড়ি বা শুষ্ক মুখে জ্বালা করতে পারে" },
  },
  {
    when: (p) => p.hairConcerns?.some((c) => ["color-treated", "dry-flaky-scalp"].includes(c)),
    rule: { re: /lauryl sulfate|laureth sulfate|alcohol denat/i, en: "Strong cleansers can dry colour-treated hair or a dry scalp", bn: "শক্তিশালী ক্লিনজার রং করা চুল বা শুষ্ক ত্বক আরও শুষ্ক করতে পারে" },
  },
];

const PREFERENCE_RULES: Record<string, Rule> = {
  "fragrance-free": { re: /parfum|fragrance|perfume/i, en: "Not fragrance-free", bn: "সুগন্ধিমুক্ত নয়" },
  "soap-free": { re: /sodium (palmate|tallowate|cocoate|palm kernelate)|saponified/i, en: "Contains soap", bn: "সাবান আছে" },
  vegan: { re: /lanolin|beeswax|cera alba|carmine|collagen|keratin|tallow|milk|honey/i, en: "Contains an animal-derived ingredient", bn: "প্রাণিজ উপাদান আছে" },
};

export function careFlags(ingredients: string[], profile: HealthProfile): CareFlag[] {
  const flags: CareFlag[] = [];
  const hits = (re: RegExp) => ingredients.filter((i) => re.test(i));
  const push = (key: string, rule: Rule) => {
    const found = hits(rule.re);
    if (found.length && !flags.some((f) => f.key === key)) flags.push({ key, en: rule.en, bn: rule.bn, ingredients: found });
  };
  for (const s of profile.careSensitivities ?? []) if (SENSITIVITY_RULES[s]) push(`s:${s}`, SENSITIVITY_RULES[s]);
  // Free-text sensitivities the user typed: match the words directly.
  for (const s of (profile.careSensitivities ?? []).filter((x) => !SENSITIVITY_RULES[x] && x !== "none" && x.length > 2)) {
    push(`c:${s}`, { re: new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), en: `Contains ${s}`, bn: `${s} আছে` });
  }
  for (const c of CONCERN_RULES) if (c.when(profile)) push(`k:${c.rule.en}`, c.rule);
  for (const p of profile.carePreferences ?? []) if (PREFERENCE_RULES[p]) push(`p:${p}`, PREFERENCE_RULES[p]);
  return flags;
}

export function hasCareProfile(p: HealthProfile): boolean {
  return Boolean(
    p.skinType ||
      [p.skinConcerns, p.oralConcerns, p.hairConcerns, p.careSensitivities, p.carePreferences].some((xs) => (xs ?? []).some((x) => x !== "none")),
  );
}

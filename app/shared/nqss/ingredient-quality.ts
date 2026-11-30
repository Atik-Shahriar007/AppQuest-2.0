/**
 * NQSS v1.1 Ingredient Quality component (methodology section 4.9).
 *
 * Starts at 10 points and deducts for additives according to their function and the strength of
 * the evidence behind a concern. Pure, deterministic, no I/O.
 *
 * Principles (methodology 4.9.1):
 * - A permitted additive is not "harmful" by default. Food acids, raising agents, lecithin, plant
 *   gums, food-derived colours and added vitamins or minerals cost nothing.
 * - Deductions grow with the evidence: processing markers (0.5) < preservatives, synthetic
 *   antioxidants, artificial flavour (1) < sulphites, BHA, non-azo synthetic colours (1.5) <
 *   EU warning-label azo colours and non-sugar sweeteners (2) < partially hydrogenated fat (3).
 * - Only additives count towards "too many additives". A long list of spices is not penalised.
 * - Sugar, salt and fat amounts are scored by the nutrient components, never here.
 */

export type AdditiveTier = "none" | "marker" | "moderate" | "elevated" | "high" | "severe";

export const TIER_POINTS: Record<AdditiveTier, number> = {
  none: 0,
  marker: 0.5,
  moderate: 1,
  elevated: 1.5,
  high: 2,
  severe: 3,
};

export type AdditiveClass =
  | "acid"
  | "raising_agent"
  | "emulsifier"
  | "thickener"
  | "humectant"
  | "preservative"
  | "antioxidant"
  | "colour_natural"
  | "colour_caramel"
  | "colour_synthetic"
  | "colour_unspecified"
  | "flavour_natural"
  | "flavour_nature_identical"
  | "flavour_artificial"
  | "flavour_unspecified"
  | "flavour_enhancer"
  | "sweetener"
  | "anticaking"
  | "fortificant"
  | "processed_ingredient"
  | "hydrogenated_fat"
  | "undisclosed_blend"
  | "other";

export type AdditiveFinding = {
  /** Display name, e.g. "Sodium benzoate". */
  name: string;
  /** "E211" when the label gave or implied a code. */
  code: string | null;
  cls: AdditiveClass;
  tier: AdditiveTier;
  points: number;
  /** One plain sentence: why this costs points, or why it does not. */
  reason: string;
};

export type IngredientQualityResult = {
  points: number;
  max: 10;
  /** Every additive found, including the ones that cost nothing. */
  findings: AdditiveFinding[];
  /** Additives that cost points (the count used for the "many additives" rule). */
  concernCount: number;
  complexityDeduction: number;
  flags: string[];
  /** Other-than-zero-cost additives that were not in the dictionary. */
  unclassified: string[];
  /** Computed by fixed rules from the declared ingredient list. */
  provenance: "declared";
};

type Entry = { name: string; cls: AdditiveClass; tier: AdditiveTier; reason: string };

const R = {
  acid: "Food acid also found naturally in fruit; no safety concern at food levels.",
  raising: "Raising agent used in home baking too.",
  gum: "Plant-derived thickener or stabiliser with a long safety record.",
  emulsifier: "Industrial emulsifier. Safe at permitted levels, but a marker of a highly processed recipe.",
  modStarch: "Chemically modified starch, a marker of industrial processing.",
  polyol: "Humectant that keeps the product moist; a processing marker.",
  phosphate: "Phosphate additive; adds phosphorus and signals heavy processing.",
  benzoate: "Preservative. Permitted, but can form traces of benzene with vitamin C in drinks.",
  sorbate: "Mild preservative with a good safety record; still a sign of a long shelf-life recipe.",
  propionate: "Mould inhibitor common in packaged bread; low concern.",
  sulphite: "Sulphite preservative. Can trigger reactions in people with asthma or sulphite sensitivity.",
  tbhq: "Synthetic antioxidant that keeps oils from going rancid. Permitted within strict limits.",
  bha: "Synthetic antioxidant classified by IARC as possibly carcinogenic (group 2B).",
  azo: "Synthetic colour that carries a mandatory EU warning: may affect activity and attention in children.",
  synthColour: "Synthetic colour with no nutritional purpose.",
  caramel34: "Ammonia or sulphite caramel colour; can contain 4-MEI, a by-product under regulatory limits.",
  natColour: "Colour from a food source.",
  nss: "Non-sugar sweetener. WHO (2023) advises against relying on these to control weight.",
  enhancer: "Flavour enhancer. Considered safe, but it makes salty snacks more moreish and signals processing.",
  antiCaking: "Anti-caking agent; a processing marker with low concern.",
  fortificant: "Added vitamin or mineral; never penalised.",
  pho: "Partially hydrogenated fat, the main source of industrial trans fat. WHO calls for its elimination.",
};

/** E/INS code -> entry. Codes are normalised to digits plus an optional letter, e.g. "150d", "331". */
const CODES: Record<string, Entry> = {
  // Colours
  "100": { name: "Curcumin (turmeric)", cls: "colour_natural", tier: "none", reason: R.natColour },
  "101": { name: "Riboflavin", cls: "colour_natural", tier: "none", reason: R.natColour },
  "102": { name: "Tartrazine", cls: "colour_synthetic", tier: "high", reason: R.azo },
  "104": { name: "Quinoline yellow", cls: "colour_synthetic", tier: "high", reason: R.azo },
  "110": { name: "Sunset yellow", cls: "colour_synthetic", tier: "high", reason: R.azo },
  "122": { name: "Carmoisine", cls: "colour_synthetic", tier: "high", reason: R.azo },
  "124": { name: "Ponceau 4R", cls: "colour_synthetic", tier: "high", reason: R.azo },
  "127": { name: "Erythrosine", cls: "colour_synthetic", tier: "elevated", reason: R.synthColour },
  "129": { name: "Allura red", cls: "colour_synthetic", tier: "high", reason: R.azo },
  "132": { name: "Indigo carmine", cls: "colour_synthetic", tier: "elevated", reason: R.synthColour },
  "133": { name: "Brilliant blue", cls: "colour_synthetic", tier: "elevated", reason: R.synthColour },
  "141": { name: "Copper chlorophyllin", cls: "colour_natural", tier: "none", reason: R.natColour },
  "150a": { name: "Plain caramel", cls: "colour_natural", tier: "none", reason: "Caramel made by heating sugar." },
  "150b": { name: "Caustic sulphite caramel", cls: "colour_caramel", tier: "moderate", reason: R.caramel34 },
  "150c": { name: "Ammonia caramel", cls: "colour_caramel", tier: "moderate", reason: R.caramel34 },
  "150d": { name: "Sulphite ammonia caramel", cls: "colour_caramel", tier: "moderate", reason: R.caramel34 },
  "155": { name: "Brown HT", cls: "colour_synthetic", tier: "elevated", reason: R.synthColour },
  "160a": { name: "Beta-carotene", cls: "colour_natural", tier: "none", reason: "Plant pigment; the body turns it into vitamin A." },
  "160c": { name: "Paprika extract", cls: "colour_natural", tier: "none", reason: R.natColour },
  // Preservatives
  "200": { name: "Sorbic acid", cls: "preservative", tier: "marker", reason: R.sorbate },
  "202": { name: "Potassium sorbate", cls: "preservative", tier: "marker", reason: R.sorbate },
  "210": { name: "Benzoic acid", cls: "preservative", tier: "moderate", reason: R.benzoate },
  "211": { name: "Sodium benzoate", cls: "preservative", tier: "moderate", reason: R.benzoate },
  "220": { name: "Sulphur dioxide", cls: "preservative", tier: "elevated", reason: R.sulphite },
  "223": { name: "Sodium metabisulphite", cls: "preservative", tier: "elevated", reason: R.sulphite },
  "224": { name: "Potassium metabisulphite", cls: "preservative", tier: "elevated", reason: R.sulphite },
  "249": { name: "Potassium nitrite", cls: "preservative", tier: "high", reason: "Curing salt; forms nitrosamines in processed meat." },
  "250": { name: "Sodium nitrite", cls: "preservative", tier: "high", reason: "Curing salt; forms nitrosamines in processed meat." },
  "260": { name: "Acetic acid", cls: "acid", tier: "none", reason: "Vinegar acid." },
  "262": { name: "Sodium acetate", cls: "acid", tier: "none", reason: "Salt of vinegar acid; low concern." },
  "270": { name: "Lactic acid", cls: "acid", tier: "none", reason: R.acid },
  "280": { name: "Propionic acid", cls: "preservative", tier: "marker", reason: R.propionate },
  "281": { name: "Sodium propionate", cls: "preservative", tier: "marker", reason: R.propionate },
  "282": { name: "Calcium propionate", cls: "preservative", tier: "marker", reason: R.propionate },
  "296": { name: "Malic acid", cls: "acid", tier: "none", reason: R.acid },
  // Antioxidants and acids
  "300": { name: "Ascorbic acid (vitamin C)", cls: "antioxidant", tier: "none", reason: "Vitamin C." },
  "306": { name: "Tocopherols (vitamin E)", cls: "antioxidant", tier: "none", reason: "Vitamin E." },
  "307": { name: "Alpha-tocopherol", cls: "antioxidant", tier: "none", reason: "Vitamin E." },
  "319": { name: "TBHQ", cls: "antioxidant", tier: "moderate", reason: R.tbhq },
  "320": { name: "BHA", cls: "antioxidant", tier: "elevated", reason: R.bha },
  "321": { name: "BHT", cls: "antioxidant", tier: "moderate", reason: "Synthetic antioxidant; permitted, evidence on long-term effects is mixed." },
  "322": { name: "Lecithin", cls: "emulsifier", tier: "none", reason: "Emulsifier from soy or sunflower; a normal food component." },
  "327": { name: "Calcium lactate", cls: "acid", tier: "none", reason: R.acid },
  "330": { name: "Citric acid", cls: "acid", tier: "none", reason: R.acid },
  "331": { name: "Sodium citrate", cls: "acid", tier: "none", reason: "Acidity regulator made from citric acid." },
  "338": { name: "Phosphoric acid", cls: "acid", tier: "marker", reason: "Acid used in colas; adds phosphorus with no nutritional benefit." },
  // Gums, thickeners, emulsifiers
  "170": { name: "Calcium carbonate", cls: "fortificant", tier: "none", reason: "Source of calcium." },
  "407": { name: "Carrageenan", cls: "thickener", tier: "marker", reason: "Seaweed-derived thickener; permitted, though some studies question gut effects." },
  "410": { name: "Locust bean gum", cls: "thickener", tier: "none", reason: R.gum },
  "412": { name: "Guar gum", cls: "thickener", tier: "none", reason: R.gum },
  "414": { name: "Gum arabic", cls: "thickener", tier: "none", reason: R.gum },
  "415": { name: "Xanthan gum", cls: "thickener", tier: "none", reason: R.gum },
  "418": { name: "Gellan gum", cls: "thickener", tier: "none", reason: R.gum },
  "420": { name: "Sorbitol", cls: "humectant", tier: "marker", reason: R.polyol },
  "422": { name: "Glycerol", cls: "humectant", tier: "marker", reason: R.polyol },
  "433": { name: "Polysorbate 80", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "435": { name: "Polysorbate 60", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "440": { name: "Pectin", cls: "thickener", tier: "none", reason: "Fruit fibre used as a gelling agent." },
  "445": { name: "Glyceryl abietate", cls: "emulsifier", tier: "marker", reason: "Wood-resin ester that keeps flavour oils suspended in drinks; a processing marker." },
  "450": { name: "Diphosphates", cls: "raising_agent", tier: "marker", reason: R.phosphate },
  "451": { name: "Sodium tripolyphosphate", cls: "other", tier: "marker", reason: R.phosphate },
  "466": { name: "Carboxymethyl cellulose", cls: "thickener", tier: "marker", reason: "Synthetic cellulose thickener; animal studies suggest gut effects, human evidence is limited." },
  "470a": { name: "Fatty acid salts", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "471": { name: "Mono- and diglycerides", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "472e": { name: "DATEM", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "473": { name: "Sucrose esters", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "475": { name: "Polyglycerol esters", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "476": { name: "PGPR", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "477": { name: "Propylene glycol esters", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "481": { name: "Sodium stearoyl lactylate", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  "500": { name: "Sodium bicarbonate", cls: "raising_agent", tier: "none", reason: R.raising },
  "503": { name: "Ammonium bicarbonate", cls: "raising_agent", tier: "none", reason: R.raising },
  "501": { name: "Potassium carbonates", cls: "raising_agent", tier: "none", reason: R.raising },
  "508": { name: "Potassium chloride", cls: "other", tier: "none", reason: "Salt substitute; supplies potassium." },
  "541": { name: "Sodium aluminium phosphate", cls: "raising_agent", tier: "marker", reason: "Aluminium-based raising agent; EFSA has lowered tolerable aluminium intake." },
  "551": { name: "Silicon dioxide", cls: "anticaking", tier: "marker", reason: R.antiCaking },
  "554": { name: "Sodium aluminium silicate", cls: "anticaking", tier: "marker", reason: "Aluminium-based anti-caking agent; EFSA has lowered tolerable aluminium intake." },
  // Flavour enhancers
  "621": { name: "Monosodium glutamate (MSG)", cls: "flavour_enhancer", tier: "marker", reason: R.enhancer },
  "627": { name: "Disodium guanylate", cls: "flavour_enhancer", tier: "marker", reason: R.enhancer },
  "631": { name: "Disodium inosinate", cls: "flavour_enhancer", tier: "marker", reason: R.enhancer },
  "635": { name: "Disodium ribonucleotides", cls: "flavour_enhancer", tier: "marker", reason: R.enhancer },
  // Glazing, sweeteners, other
  "903": { name: "Carnauba wax", cls: "other", tier: "marker", reason: "Glazing wax; a processing marker." },
  "950": { name: "Acesulfame K", cls: "sweetener", tier: "high", reason: R.nss },
  "951": { name: "Aspartame", cls: "sweetener", tier: "high", reason: `${R.nss} IARC lists aspartame as possibly carcinogenic (2B).` },
  "952": { name: "Cyclamate", cls: "sweetener", tier: "high", reason: R.nss },
  "954": { name: "Saccharin", cls: "sweetener", tier: "high", reason: R.nss },
  "955": { name: "Sucralose", cls: "sweetener", tier: "high", reason: R.nss },
  "960": { name: "Steviol glycosides", cls: "sweetener", tier: "moderate", reason: "Plant-derived non-sugar sweetener; WHO's 2023 advice still applies." },
  "999": { name: "Quillaia extract", cls: "emulsifier", tier: "marker", reason: "Tree-bark foaming agent; a processing marker." },
  "1420": { name: "Acetylated starch", cls: "thickener", tier: "marker", reason: R.modStarch },
  "1422": { name: "Acetylated distarch adipate", cls: "thickener", tier: "marker", reason: R.modStarch },
  "1442": { name: "Hydroxypropyl distarch phosphate", cls: "thickener", tier: "marker", reason: R.modStarch },
  "1450": { name: "Starch sodium octenyl succinate", cls: "thickener", tier: "marker", reason: R.modStarch },
};

/** Named additives that labels often print without a code. Order matters: first match wins per code. */
const NAMES: { re: RegExp; code: string }[] = [
  { re: /sodium benzoate/, code: "211" },
  { re: /potassium sorbate/, code: "202" },
  { re: /sorbic acid/, code: "200" },
  { re: /calcium propionate/, code: "282" },
  { re: /sodium metabisul(ph|f)ite/, code: "223" },
  { re: /aspartame/, code: "951" },
  { re: /acesulfame/, code: "950" },
  { re: /sucralose/, code: "955" },
  { re: /saccharin/, code: "954" },
  { re: /cyclamate/, code: "952" },
  { re: /steviol|stevia/, code: "960" },
  { re: /monosodium glutamate|\bmsg\b(?! added)|\bmonosodium\b(?!\s+(glutamate|sul))/, code: "621" },
  { re: /guanylate/, code: "627" },
  { re: /inosinate/, code: "631" },
  { re: /\btbhq\b/, code: "319" },
  { re: /citric acid/, code: "330" },
  { re: /ascorbic acid|vitamin c\b/, code: "300" },
  { re: /malic acid/, code: "296" },
  { re: /(tri-?\s?)?sodium citrate/, code: "331" },
  { re: /calcium lactate/, code: "327" },
  { re: /phosphoric acid/, code: "338" },
  { re: /xanthan/, code: "415" },
  { re: /guar gum/, code: "412" },
  { re: /gum arabic|gum acacia/, code: "414" },
  { re: /gellan/, code: "418" },
  { re: /carboxy\s?methyl cellulose|\bcmc\b/, code: "466" },
  { re: /sorbitol/, code: "420" },
  { re: /glycerin|glycerol/, code: "422" },
  { re: /lecithin/, code: "322" },
  { re: /sodium tripolyphosphate/, code: "451" },
  { re: /sodium (acid )?pyrophosphate/, code: "450" },
  { re: /sodium bi\s?carbonate/, code: "500" },
  { re: /ammonium bi\s?carbonate/, code: "503" },
  { re: /potassium chloride/, code: "508" },
  { re: /silicon dioxide/, code: "551" },
  { re: /glyceryl abi?etate/, code: "445" },
  { re: /quillaia/, code: "999" },
  { re: /beta-?carotene|bota-?carotene/, code: "160a" },
  { re: /paprika (extract|oleoresin)/, code: "160c" },
  { re: /chlorophyll/, code: "141" },
  { re: /quinoline yellow/, code: "104" },
  { re: /lactic acid/, code: "270" },
];

/** Named items without an E-number. */
type NamedRule = { re: RegExp; entry: Entry; key: string };
const NAMED_RULES: NamedRule[] = [
  {
    key: "pho",
    re: /(?<!non[-\s])(partially\s+)?hydrogenated\s+(vegetable\s+)?(fat|oil)|\bdalda\b|vanaspati/,
    entry: { name: "Hydrogenated fat", cls: "hydrogenated_fat", tier: "severe", reason: R.pho },
  },
  {
    key: "margarine",
    re: /margarine|shortening/,
    entry: { name: "Margarine or shortening", cls: "processed_ingredient", tier: "marker", reason: "Industrial fat blend; may contain hydrogenated fat unless stated otherwise." },
  },
  {
    key: "hfcs",
    re: /high fructose corn syrup|\bcorn syrup\b/,
    entry: { name: "Corn syrup", cls: "processed_ingredient", tier: "marker", reason: "Industrial sweetener, a marker of ultra-processing. Its sugar is scored separately." },
  },
  {
    key: "glucose_syrup",
    re: /liquid glucose|glucose syrup/,
    entry: { name: "Glucose syrup", cls: "processed_ingredient", tier: "marker", reason: "Industrial sweetener, a marker of ultra-processing. Its sugar is scored separately." },
  },
  {
    key: "invert",
    re: /invert (syrup|sugar)/,
    entry: { name: "Invert syrup", cls: "processed_ingredient", tier: "marker", reason: "Industrial sweetener, a marker of ultra-processing. Its sugar is scored separately." },
  },
  {
    key: "maltodextrin",
    re: /maltodextrin/,
    entry: { name: "Maltodextrin", cls: "processed_ingredient", tier: "marker", reason: "Refined starch filler, a marker of ultra-processing." },
  },
  {
    key: "hydrolysed_protein",
    re: /hydroly[sz]ed (vegetable |soy |soya )?protein/,
    entry: { name: "Hydrolysed protein", cls: "flavour_enhancer", tier: "marker", reason: "Savoury flavouring that contains free glutamate; a processing marker." },
  },
  {
    key: "textured_protein",
    re: /textured (vegetable |soy |soya )?protein/,
    entry: { name: "Textured soy protein", cls: "processed_ingredient", tier: "marker", reason: "Extruded protein, a marker of industrial processing." },
  },
  {
    key: "yeast_extract",
    re: /yeast extract/,
    entry: { name: "Yeast extract", cls: "flavour_enhancer", tier: "marker", reason: "Savoury flavouring that contains free glutamate." },
  },
  {
    key: "modified_starch",
    re: /modified (potato |corn |tapioca )?starch/,
    entry: { name: "Modified starch", cls: "thickener", tier: "marker", reason: R.modStarch },
  },
  {
    key: "emulsifier_blend",
    re: /finamul|cake gel/,
    entry: { name: "Emulsifier blend", cls: "emulsifier", tier: "marker", reason: R.emulsifier },
  },
  {
    key: "cloudifier",
    re: /cloudifier/,
    entry: { name: "Cloudifier", cls: "emulsifier", tier: "marker", reason: "Emulsion that makes a drink look like juice; a processing marker." },
  },
  {
    key: "fortificant",
    re: /vitamin|mineral|ferric|iron|potassium iodide|iodi[sz]ed|fortified/,
    entry: { name: "Added vitamins or minerals", cls: "fortificant", tier: "none", reason: R.fortificant },
  },
];

const ART_FLAVOUR = /artificial[^,;]*flavou?r|flavou?r[^,;]*artificial/;
const NI_FLAVOUR = /nat(ure|ural)[\s-]*identical/;
const NAT_FLAVOUR = /natural (flavou?r|flavoring)|natural[^,;]*flavou?r/;
const ANY_FLAVOUR = /flavou?r(?! enhancer)|flavoring|vanillin/;
const COLOUR_WORD = /colou?r/;
const NATURAL_COLOUR_HINT = /natural|caramel|beta|carotene|paprika|turmeric|chlorophyll|cocoa/;

/** Pull E/INS codes, plus bare 3-4 digit codes inside brackets ("Preservatives (202, 211)"). */
export function extractCodes(raw: string): string[] {
  // "331(iii)" and "500 (ii)" are sub-types; drop the roman numeral so brackets do not nest.
  const text = raw.replace(/\(\s*(i{1,3}|iv|v)\s*\)/gi, "");
  const out: string[] = [];
  const norm = (n: string, suffix?: string) => {
    let code = n.replace(/^0+/, "");
    const s = (suffix ?? "").toLowerCase().replace(/[()\s]/g, "");
    // Keep a letter suffix only when the dictionary knows it (150d, 160a, 470a, 472e).
    if (s && /^[a-e]$/.test(s) && CODES[`${code}${s}`]) code = `${code}${s}`;
    return code;
  };
  const prefixed = /\b(?:e|ins)\s*-?\s*(\d{3,4})\s*([a-e]\b|\(?[a-e]\)?(?=[\s,).]))?/gi;
  let m: RegExpExecArray | null;
  while ((m = prefixed.exec(text))) out.push(norm(m[1], m[2]));
  // Bare codes: only inside brackets, only numbers in additive ranges, never percentages.
  const groups = text.match(/[([{][^()[\]{}]*[)\]}]/g) ?? [];
  for (const g of groups) {
    const bare = /(?<![\w.%-])(\d{3,4})([a-e])?(?![\d%.]|\s*%)/gi;
    while ((m = bare.exec(g))) {
      const n = Number(m[1]);
      if ((n >= 100 && n <= 999) || (n >= 1400 && n <= 1520)) out.push(norm(m[1], m[2]));
    }
  }
  return out;
}

function splitTopLevel(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of text) {
    if ("([{".includes(ch)) depth++;
    if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    if ((ch === "," || ch === ";") && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function nameCodes(segment: string): string[] {
  return NAMES.filter((n) => n.re.test(segment)).map((n) => n.code);
}

function round05(x: number): number {
  return Math.round(x * 2) / 2;
}

/**
 * Score the ingredient list. Returns null when there is no usable ingredient text, so the
 * component is unavailable rather than zero.
 */
export function assessIngredientQuality(ingredientsText: string): IngredientQualityResult | null {
  // Bilingual labels: score the English part when it is given in brackets.
  const ascii = ingredientsText.replace(/[^\x00-\x7f]+/g, " ").trim();
  const text = ascii.toLowerCase();
  if (text.replace(/[^a-z]/g, "").length < 3) return null;

  const findings: AdditiveFinding[] = [];
  const flags: string[] = [];
  const unclassified: string[] = [];
  const seen = new Set<string>();

  const add = (key: string, f: Omit<AdditiveFinding, "points">) => {
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({ ...f, points: TIER_POINTS[f.tier] });
  };

  const addCode = (code: string) => {
    const e = CODES[code];
    if (!e) {
      if (!seen.has(`E${code}`)) unclassified.push(`E${code}`);
      add(`E${code}`, { name: `E${code}`, code: `E${code}`, cls: "other", tier: "marker", reason: "Food additive not yet in the NutriScan dictionary; counted as a processing marker." });
      return;
    }
    add(`E${code}`, { name: e.name, code: `E${code}`, cls: e.cls, tier: e.tier, reason: e.reason });
  };

  // 1. Coded and named additives anywhere in the list.
  // "Natural food color (INS 150d)" is scored by its code, whatever the wording says.
  const withoutNonHydrogenated = text.replace(/non[-\s]?hydrogenated/g, "");
  for (const code of extractCodes(text)) addCode(code);
  for (const code of nameCodes(withoutNonHydrogenated)) addCode(code);
  for (const rule of NAMED_RULES) {
    if (rule.key === "fortificant") continue; // fortificants: only recorded, see below
    if (rule.key === "margarine" && seen.has("pho")) continue;
    if (rule.key === "modified_starch" && [...seen].some((k) => /^E14\d\d$/.test(k))) continue;
    if (rule.re.test(withoutNonHydrogenated)) add(rule.key, { ...rule.entry, code: null });
  }
  if (NAMED_RULES.find((r) => r.key === "fortificant")!.re.test(text)) {
    const r = NAMED_RULES.find((x) => x.key === "fortificant")!;
    add("fortificant", { ...r.entry, code: null });
  }

  // 2. Per-segment generic wording: colours, flavours, preservatives with no code or name.
  let flavour: { tier: AdditiveTier; cls: AdditiveClass; name: string; reason: string } | null = null;
  const pickFlavour = (f: NonNullable<typeof flavour>) => {
    if (!flavour || TIER_POINTS[f.tier] > TIER_POINTS[flavour.tier]) flavour = f;
  };
  for (const seg of splitTopLevel(text)) {
    const segCodes = [...extractCodes(seg), ...nameCodes(seg)];
    const hasColourCode = segCodes.some((c) => CODES[c]?.cls.startsWith("colour"));
    if (COLOUR_WORD.test(seg) && !hasColourCode && !/colou?r(ed)? ?(-| )?treated/.test(seg)) {
      if (/synthetic|artificial/.test(seg)) {
        add("colour_synthetic_generic", { name: "Synthetic colour", code: null, cls: "colour_synthetic", tier: "elevated", reason: R.synthColour });
      } else if (!NATURAL_COLOUR_HINT.test(seg)) {
        add("colour_unspecified", { name: "Unspecified food colour", code: null, cls: "colour_unspecified", tier: "moderate", reason: "Colour added without saying which one, so it could be synthetic." });
      }
    }
    if (ANY_FLAVOUR.test(seg)) {
      if (ART_FLAVOUR.test(seg)) pickFlavour({ tier: "moderate", cls: "flavour_artificial", name: "Artificial flavour", reason: "Synthetic flavouring that imitates a food the product may not contain." });
      else if (NI_FLAVOUR.test(seg)) pickFlavour({ tier: "marker", cls: "flavour_nature_identical", name: "Nature-identical flavour", reason: "Lab-made copy of a natural flavour; a processing marker." });
      else if (NAT_FLAVOUR.test(seg)) pickFlavour({ tier: "none", cls: "flavour_natural", name: "Natural flavour", reason: "Flavouring from a natural source." });
      else pickFlavour({ tier: "marker", cls: "flavour_unspecified", name: "Flavouring (type not stated)", reason: "Added flavouring of unstated origin; a processing marker." });
    }
    if (/preservative/.test(seg) && segCodes.length === 0) {
      add("preservative_generic", { name: "Preservative (type not stated)", code: null, cls: "preservative", tier: "moderate", reason: "Preservative added without saying which one." });
    }
    if (/(emulsifier|stabili[sz]|thickener|humectant)/.test(seg) && segCodes.length === 0 && !/\(/.test(seg)) {
      add(`generic:${seg.slice(0, 24)}`, { name: "Emulsifier or stabiliser (type not stated)", code: null, cls: "emulsifier", tier: "marker", reason: R.emulsifier });
    }
    // An undisclosed seasoning or tastemaker without its own ingredient list.
    if (/seasoning|tastemaker|taste maker/.test(seg) && !/[([:]/.test(seg)) {
      add(`blend:${seg.slice(0, 24)}`, { name: "Seasoning blend (contents not listed)", code: null, cls: "undisclosed_blend", tier: "moderate", reason: "Seasoning whose contents are not listed; these blends usually carry flavour enhancers and salt." });
    }
  }
  if (flavour) {
    const f = flavour as { tier: AdditiveTier; cls: AdditiveClass; name: string; reason: string };
    add("flavour", { name: f.name, code: null, cls: f.cls, tier: f.tier, reason: f.reason });
  }

  // 3. Benzoate with vitamin C in the same product (benzene formation, FDA 2006 survey).
  if (seen.has("E211") && seen.has("E300")) {
    flags.push("benzoate_with_vitamin_c");
    const f = findings.find((x) => x.code === "E211")!;
    f.points += 0.5;
    f.reason = `${f.reason} This product contains both.`;
  }
  if (findings.some((f) => f.cls === "hydrogenated_fat")) flags.push("contains_hydrogenated_fat");
  if (findings.some((f) => f.cls === "sweetener")) flags.push("contains_non_sugar_sweetener");
  if (findings.some((f) => f.cls === "colour_synthetic" && f.tier === "high")) flags.push("contains_eu_warning_colour");

  const concerning = findings.filter((f) => f.points > 0);
  const concernCount = concerning.length;
  // Section 4.9.4: only additives count, never ordinary food ingredients.
  const complexityDeduction = concernCount >= 12 ? 2 : concernCount >= 8 ? 1 : 0;
  if (complexityDeduction > 0) flags.push(`many_additives:${concernCount}`);

  const deductions = concerning.reduce((s, f) => s + f.points, 0) + complexityDeduction;
  const points = Math.max(0, Math.min(10, round05(10 - deductions)));

  findings.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  return { points, max: 10, findings, concernCount, complexityDeduction, flags, unclassified, provenance: "declared" };
}

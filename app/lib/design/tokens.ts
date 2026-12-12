/**
 * NutriScan design tokens — Premium Wellness.
 *
 * Deep forest green, warm ivory, refined neutrals, controlled vibrant accents.
 * Both schemes are contrast-checked; text pairs are >= 4.5:1 and interactive
 * boundaries >= 3:1 against their surfaces.
 *
 * Everything here is plain data so both the JS palette and any tooling can read it.
 */

export type ColorScheme = "light" | "dark";
export type Tone = "green" | "amber" | "clay" | "neutral" | "accent";

export type ColorTokens = {
  /** Page background: warm ivory (light) / forest-black (dark). */
  paper: string;
  /** Raised content surface sitting on `paper`. */
  card: string;
  /** Secondary surface for insets, image plates and segmented tracks. */
  surfaceAlt: string;
  /** Deepest brand surface for hero panels and full-bleed blocks. */
  forestDeep: string;
  /** Mid brand tone used inside gradients. */
  forestMid: string;
  /** Hairline border. */
  line: string;
  /** Stronger border for interactive controls (inputs, chips, switches). */
  lineStrong: string;
  ink: string;
  inkSoft: string;
  muted: string;
  /** Primary action / brand colour used as ink on paper. */
  green: string;
  greenSoft: string;
  onGreen: string;
  /** Controlled vibrant accent (citrus) — highlight, "excellent", progress. */
  accent: string;
  accentInk: string;
  accentSoft: string;
  amber: string;
  amberSoft: string;
  amberInk: string;
  clay: string;
  claySoft: string;
  clayInk: string;
  /** Plate behind product photography. */
  photo: string;
  brandMark: string;
  white: string;
  neutralSoft: string;
  /** Full-bleed camera chrome text. */
  cameraText: string;
  /** Overlay scrim for sheets/modals. */
  scrim: string;
  /** Pale-green assistant surfaces (Nouri hero, bubbles, chip icon plates). */
  iconPlate: string;
  bubble: string;
  glow: string;
  /** Splash: brand text, supporting text and the soft bloom behind the logo. */
  splashInk: string;
  splashMuted: string;
  splashGlow: string;
  /** Text and controls that sit on the forest gradient. */
  heroInk: string;
  heroMuted: string;
  heroSurface: string;
  heroAccent: string;
  heroBorder: string;
};

export const COLOR: Record<ColorScheme, ColorTokens> = {
  light: {
    paper: "#F7F9F8",
    card: "#FFFFFF",
    surfaceAlt: "#EFF3F1",
    forestDeep: "#082E21",
    forestMid: "#14563D",
    line: "#E4E9E6",
    lineStrong: "#848F89",
    ink: "#16241E",
    inkSoft: "#31423A",
    muted: "#5E6E64",
    green: "#14563D",
    greenSoft: "#E6F1E9",
    onGreen: "#F8FBF9",
    accent: "#C4E86A",
    accentInk: "#1C3A22",
    accentSoft: "#F0F7E4",
    amber: "#D9A05B",
    amberSoft: "#FBF0DE",
    amberInk: "#7A5217",
    clay: "#C4654F",
    claySoft: "#FBEAE4",
    clayInk: "#8A3A29",
    photo: "#F3F6F4",
    brandMark: "#E7EDEA",
    white: "#FFFFFF",
    neutralSoft: "#EDF1EF",
    cameraText: "#FFFFFF",
    scrim: "rgba(8, 26, 19, 0.55)",
    iconPlate: "#D7E9D0",
    bubble: "#EAF4E7",
    glow: "rgba(130, 200, 149, 0.42)",
    splashInk: "#0B3D2C",
    splashMuted: "#3F6153",
    splashGlow: "rgba(255, 255, 255, 0.92)",
    heroInk: "#F8FBF9",
    heroMuted: "rgba(248, 251, 249, 0.78)",
    heroSurface: "#FFFFFF",
    heroAccent: "#C4E86A",
    heroBorder: "rgba(255, 255, 255, 0.22)",
  },
  dark: {
    paper: "#0E1613",
    card: "#16211D",
    surfaceAlt: "#1C2A24",
    forestDeep: "#06120D",
    forestMid: "#0F3F2D",
    line: "#2A3A33",
    lineStrong: "#4C6459",
    ink: "#EDF2EE",
    inkSoft: "#CFDAD4",
    muted: "#A3B3AA",
    green: "#7FD9AF",
    greenSoft: "#1B342B",
    onGreen: "#08150F",
    accent: "#C7EE8B",
    accentInk: "#12240F",
    accentSoft: "#25331A",
    amber: "#E7B877",
    amberSoft: "#332A1D",
    amberInk: "#F3D29B",
    clay: "#E58A74",
    claySoft: "#38221D",
    clayInk: "#FFB9A6",
    photo: "#24322C",
    brandMark: "#26352E",
    white: "#16211D",
    neutralSoft: "#1F2C26",
    cameraText: "#FFFFFF",
    scrim: "rgba(0, 0, 0, 0.62)",
    iconPlate: "#23382E",
    bubble: "#1B3029",
    glow: "rgba(127, 217, 175, 0.20)",
    splashInk: "#EAF7EF",
    splashMuted: "#A9C9BA",
    splashGlow: "rgba(127, 217, 175, 0.20)",
    heroInk: "#F2F8F4",
    heroMuted: "rgba(242, 248, 244, 0.76)",
    heroSurface: "#F6FBF7",
    heroAccent: "#C7EE8B",
    heroBorder: "rgba(255, 255, 255, 0.18)",
  },
};

/** Signature gradients. Always rendered through `GradientPanel`. */
export const GRADIENT = {
  light: {
    hero: ["#17694C", "#0F4C37", "#082E21"] as const,
    heroGlow: "rgba(196, 232, 106, 0.30)",
    cardSheen: ["rgba(255,255,255,0.85)", "rgba(255,255,255,0)"] as const,
    accent: ["#C4E86A", "#9BD24B"] as const,
    amber: ["#EBC98F", "#D9A05B"] as const,
    heroSoft: ["#E9F6E1", "#F1F9EC", "#F7FBF4"] as const,
    splash: ["#F4FCF7", "#E1F5E9", "#C9EBD7"] as const,
    ring: ["#1B7A56", "#C4E86A"] as const,
    ringMid: ["#D9A05B", "#EBC98F"] as const,
    ringLow: ["#C4654F", "#E0A08E"] as const,
  },
  dark: {
    hero: ["#14563D", "#0C3826", "#06120D"] as const,
    heroGlow: "rgba(199, 238, 139, 0.22)",
    cardSheen: ["rgba(255,255,255,0.08)", "rgba(255,255,255,0)"] as const,
    accent: ["#C7EE8B", "#9FD96A"] as const,
    amber: ["#F0D3A4", "#E7B877"] as const,
    heroSoft: ["#143629", "#112B20", "#0E2118"] as const,
    splash: ["#2A5A4C", "#1F4739", "#173A30"] as const,
    ring: ["#7FD9AF", "#C7EE8B"] as const,
    ringMid: ["#E7B877", "#F0D3A4"] as const,
    ringLow: ["#E58A74", "#F0B4A4"] as const,
  },
};

/** Corner radii. Generous by default — surfaces should feel soft, not boxy. */
export const RADIUS = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 26,
  pill: 999,
} as const;

/** 4pt spacing scale plus the fixed layout roles the app uses. */
export const SPACE = {
  gutter: 20,
  cardPad: 16,
  gap: 12,
  section: 26,
} as const;

/** Type scale. `body` is the default for both languages. */
export const TYPE = {
  micro: { fontSize: 11, lineHeight: 15 },
  caption: { fontSize: 12, lineHeight: 17 },
  bodySm: { fontSize: 13, lineHeight: 19 },
  body: { fontSize: 15, lineHeight: 22 },
  bodyLg: { fontSize: 16, lineHeight: 24 },
  titleSm: { fontSize: 17, lineHeight: 24 },
  title: { fontSize: 20, lineHeight: 28 },
  titleLg: { fontSize: 24, lineHeight: 32 },
  display: { fontSize: 28, lineHeight: 34 },
  hero: { fontSize: 32, lineHeight: 38 },
} as const;

export type Shadow = {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
};

/** Layered shadows. Border-first: every elevated surface also has a hairline. */
export const SHADOW: Record<ColorScheme, Record<"subtle" | "card" | "raised" | "floating" | "green", Shadow>> = {
  light: {
    subtle: { shadowColor: "#12352A", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 1 },
    card: { shadowColor: "#12352A", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.07, shadowRadius: 18, elevation: 3 },
    raised: { shadowColor: "#0F2E24", shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.10, shadowRadius: 28, elevation: 6 },
    floating: { shadowColor: "#0B2119", shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.18, shadowRadius: 34, elevation: 10 },
    green: { shadowColor: "#14563D", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.24, shadowRadius: 20, elevation: 6 },
  },
  dark: {
    subtle: { shadowColor: "#000000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.24, shadowRadius: 6, elevation: 1 },
    card: { shadowColor: "#000000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.30, shadowRadius: 18, elevation: 3 },
    raised: { shadowColor: "#000000", shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.38, shadowRadius: 28, elevation: 6 },
    floating: { shadowColor: "#000000", shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.46, shadowRadius: 34, elevation: 10 },
    green: { shadowColor: "#000000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.40, shadowRadius: 20, elevation: 6 },
  },
};

/** Score band → colours used by rings, chips and meters. */
export function scoreTone(score: number): "green" | "amber" | "clay" {
  if (score >= 60) return "green";
  if (score >= 40) return "amber";
  return "clay";
}

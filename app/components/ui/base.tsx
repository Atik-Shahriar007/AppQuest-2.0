import React, { useId } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewProps,
  type StyleProp,
  type TextProps,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import type { Language } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";
import {
  COLOR,
  GRADIENT,
  RADIUS,
  SHADOW,
  TYPE,
  type ColorScheme,
  type ColorTokens,
  type Tone,
} from "@/lib/design/tokens";

const nutriScanMark = require("../../assets/images/nutriscan-mark.png");

export type Palette = ColorTokens;
export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/* ------------------------------------------------------------------ */
/* Theme hooks                                                         */
/* ------------------------------------------------------------------ */

export function useScheme(): ColorScheme {
  const { appearance } = useNutriScan();
  return appearance === "dark" ? "dark" : "light";
}

export function usePalette(): Palette {
  const scheme = useScheme();
  return COLOR[scheme];
}

export function useElevation() {
  const scheme = useScheme();
  return SHADOW[scheme];
}

export function useGradients() {
  const scheme = useScheme();
  return GRADIENT[scheme];
}

export function useType() {
  return TYPE;
}

/* ------------------------------------------------------------------ */
/* Typography                                                          */
/* ------------------------------------------------------------------ */

/**
 * Noto Sans Bengali carries both Bangla and Latin, so a single family voices the
 * interface and the two scripts keep a common rhythm.
 */
export const fontFamily = (
  _language: Language,
  weight: "regular" | "medium" | "semibold" | "bold" = "regular",
) => {
  if (weight === "bold") return "NotoSansBengali_700Bold";
  if (weight === "semibold") return "NotoSansBengali_600SemiBold";
  if (weight === "medium") return "NotoSansBengali_500Medium";
  return "NotoSansBengali_400Regular";
};

/**
 * Display face for headlines, scores and big figures: Fraunces, a warm serif that
 * reads like the name printed on a pack. Bangla has no Fraunces glyphs, so it keeps
 * Noto Sans Bengali one step bolder at the same optical weight.
 */
export const displayFamily = (
  language: Language,
  weight: "regular" | "medium" | "semibold" | "bold" = "semibold",
) =>
  language === "bn"
    ? "NotoSansBengali_700Bold"
    : weight === "bold"
      ? "Fraunces_700Bold"
      : "Fraunces_600SemiBold";

/**
 * Score numerals: a modern geometric sans (Manrope) instead of the editorial
 * serif. Scores are the one place the product needs a clean, precise, data-like
 * voice — Manrope's figures also stay aligned at tabular widths.
 */
export const scoreFamily = (
  weight: "medium" | "semibold" | "bold" | "heavy" = "bold",
) => {
  if (weight === "medium") return "Manrope_500Medium";
  if (weight === "semibold") return "Manrope_600SemiBold";
  if (weight === "heavy") return "Manrope_800ExtraBold";
  return "Manrope_700Bold";
};

export function AppText({
  children,
  style,
  weight = "regular",
  display = false,
  ...props
}: TextProps & {
  weight?: "regular" | "medium" | "semibold" | "bold";
  display?: boolean;
}) {
  const { language } = useNutriScan();
  const colors = usePalette();
  return (
    <Text
      {...props}
      style={[
        {
          color: colors.ink,
          fontFamily: display
            ? displayFamily(language, weight)
            : fontFamily(language, weight),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/* ------------------------------------------------------------------ */
/* Gradient surfaces                                                   */
/* ------------------------------------------------------------------ */

export function GradientPanel({
  colors,
  children,
  style,
  radius = 0,
  direction = "diagonal",
}: {
  colors: readonly string[];
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  direction?: "diagonal" | "vertical";
}) {
  const raw = useId();
  const id = `g${raw.replace(/[^a-zA-Z0-9]/g, "")}`;
  const vertical = direction === "vertical";
  return (
    <View style={[{ overflow: "hidden", borderRadius: radius }, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2={vertical ? "0" : "1"} y2="1">
            {colors.map((color, index) => (
              <Stop
                key={`${color}-${index}`}
                offset={colors.length === 1 ? 0 : index / (colors.length - 1)}
                stopColor={color}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}

/** Soft radial glow used behind hero content. */
export function Glow({
  color,
  size = 240,
  style,
}: {
  color: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const raw = useId();
  const id = `r${raw.replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <Svg
      width={size}
      height={size}
      style={[{ position: "absolute" }, style]}
      pointerEvents="none"
    >
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx="50%" cy="50%" r="50%" fill={`url(#${id})`} />
    </Svg>
  );
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

export function Screen({
  children,
  scroll = true,
  contentStyle,
  ...props
}: ViewProps & {
  scroll?: boolean;
  contentStyle?: ScrollViewProps["contentContainerStyle"];
}) {
  const colors = usePalette();
  const content = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, contentStyle]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.staticContent, contentStyle as object]}>{children}</View>
  );
  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.paper }]}
      {...props}
    >
      {content}
    </SafeAreaView>
  );
}

export function Divider({
  inset = 0,
  style,
}: {
  inset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  return (
    <View
      style={[
        { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.line, marginLeft: inset },
        style,
      ]}
    />
  );
}

export type CardVariant = "default" | "raised" | "flat" | "tint" | "hero";

export function Card({
  children,
  style,
  variant = "default",
  ...props
}: ViewProps & { variant?: CardVariant }) {
  const colors = usePalette();
  const shadow = useElevation();
  const byVariant: Record<CardVariant, ViewStyle> = {
    default: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, ...shadow.card },
    raised: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, ...shadow.raised },
    flat: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line },
    tint: { backgroundColor: colors.greenSoft, borderWidth: 1, borderColor: colors.line, ...shadow.subtle },
    hero: { backgroundColor: colors.forestDeep, borderWidth: 1, borderColor: colors.line, ...shadow.raised },
  };
  return (
    <View {...props} style={[styles.card, byVariant[variant], style]}>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Chips                                                               */
/* ------------------------------------------------------------------ */

export function toneColors(colors: Palette, tone: Tone) {
  switch (tone) {
    case "amber":
      return { bg: colors.amberSoft, fg: colors.amberInk, border: colors.line };
    case "clay":
      return { bg: colors.claySoft, fg: colors.clayInk, border: colors.line };
    case "accent":
      return { bg: colors.accentSoft, fg: colors.accentInk, border: colors.line };
    case "neutral":
      return { bg: colors.neutralSoft, fg: colors.muted, border: colors.line };
    default:
      return { bg: colors.greenSoft, fg: colors.green, border: colors.line };
  }
}

export function Pill({
  children,
  tone = "green",
  style,
  icon,
}: {
  children: React.ReactNode;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
  icon?: IconName;
}) {
  const colors = usePalette();
  const tone_ = toneColors(colors, tone);
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: tone_.bg, borderColor: tone_.border },
        style,
      ]}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={12} color={tone_.fg} /> : null}
      <AppText weight="semibold" style={{ color: tone_.fg, fontSize: 11.5, lineHeight: 15 }}>
        {children}
      </AppText>
    </View>
  );
}

export function IconTile({
  icon,
  tone = "green",
  size = 40,
}: {
  icon: IconName;
  tone?: Tone;
  size?: number;
}) {
  const colors = usePalette();
  const tone_ = toneColors(colors, tone);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        backgroundColor: tone_.bg,
        borderWidth: 1,
        borderColor: colors.line,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <MaterialCommunityIcons name={icon} size={Math.round(size * 0.5)} color={tone_.fg} />
    </View>
  );
}

export function StatTile({
  label,
  value,
  tone = "neutral",
  icon,
}: {
  label: string;
  value: string;
  tone?: Tone;
  icon?: IconName;
}) {
  const colors = usePalette();
  const tone_ = toneColors(colors, tone);
  return (
    <View
      style={{
        flex: 1,
        gap: 6,
        padding: 12,
        borderRadius: RADIUS.lg,
        backgroundColor: tone_.bg,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={16} color={tone_.fg} /> : null}
      <AppText display weight="bold" style={{ color: tone_.fg, fontSize: 20, lineHeight: 24 }}>
        {value}
      </AppText>
      <AppText weight="medium" style={{ color: colors.muted, fontSize: 11.5, lineHeight: 15 }}>
        {label}
      </AppText>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

export const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
    gap: 18,
  },
  staticContent: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
  },
  card: {
    borderRadius: RADIUS.xl,
    padding: 16,
    gap: 12,
    overflow: "hidden",
  },
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  brandImage: { width: 38, height: 38 },
});

export { nutriScanMark, Pressable, Image, View, Text };

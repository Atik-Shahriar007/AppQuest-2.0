import React from "react";
import { Pressable, StyleSheet, Switch, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { categoryLabel, productBrand, productName } from "@/lib/nutriscan-data";
import type { Language, Localized, Product } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";
import { RADIUS, scoreTone } from "@/lib/design/tokens";

import {
  AppText,
  Card,
  IconName,
  IconTile,
  Image,
  Pill,
  scoreFamily,
  useElevation,
  usePalette,
  type CardVariant,
} from "./base";

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export function PrimaryButton({
  title,
  onPress,
  icon,
  disabled,
  style,
  ...props
}: Omit<PressableProps, "style"> & {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  const shadow = useElevation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primary,
        {
          backgroundColor: colors.green,
          ...(disabled ? shadow.subtle : shadow.green),
          opacity: disabled ? 0.45 : pressed ? 0.93 : 1,
          transform: [{ scale: disabled ? 1 : pressed ? 0.985 : 1 }],
        },
        style,
      ]}
      {...props}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={19} color={colors.onGreen} /> : null}
      <AppText weight="semibold" style={{ color: colors.onGreen, fontSize: 15, lineHeight: 20 }}>
        {title}
      </AppText>
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
  icon,
  style,
  ...props
}: Omit<PressableProps, "style"> & {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  const shadow = useElevation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(props.disabled) }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondary,
        {
          backgroundColor: colors.card,
          borderColor: colors.line,
          ...shadow.subtle,
          opacity: props.disabled ? 0.5 : pressed ? 0.9 : 1,
          transform: [{ scale: props.disabled ? 1 : pressed ? 0.985 : 1 }],
        },
        style,
      ]}
      {...props}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={18} color={colors.green} /> : null}
      <AppText weight="semibold" style={{ color: colors.green, fontSize: 14, lineHeight: 19 }}>
        {title}
      </AppText>
    </Pressable>
  );
}

export function GhostButton({
  title,
  onPress,
  icon,
  tint,
  style,
  ...props
}: Omit<PressableProps, "style"> & {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  tint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  const color = tint ?? colors.green;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7, opacity: pressed ? 0.6 : 1 },
        style,
      ]}
      {...props}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={17} color={color} /> : null}
      <AppText weight="semibold" style={{ color, fontSize: 14, lineHeight: 19 }}>
        {title}
      </AppText>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */

export function ProductRow({
  product,
  onPress,
  aside,
}: {
  product: Product;
  onPress: () => void;
  aside?: React.ReactNode;
}) {
  const { language } = useNutriScan();
  const colors = usePalette();
  const shadow = useElevation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${productName(product, language)}, ${productBrand(product, language)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.productRow,
        { borderTopColor: colors.line, opacity: pressed ? 0.82 : 1 },
      ]}
    >
      <View style={[styles.photoFrame, { backgroundColor: colors.photo, ...shadow.subtle }]}>
        <Image source={product.image} resizeMode="contain" style={styles.photo} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <AppText weight="semibold" numberOfLines={2} style={{ fontSize: 14, lineHeight: 19 }}>
          {productName(product, language)}
        </AppText>
        <AppText style={{ color: colors.muted, fontSize: 12.5, lineHeight: 17 }} numberOfLines={1}>
          {productBrand(product, language)} · {categoryLabel(product.category, language)}
        </AppText>
      </View>
      {aside ?? (
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: colors.surfaceAlt,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.muted} />
        </View>
      )}
    </Pressable>
  );
}

/** Generic navigable row used by profile / settings / more screens. */
export function ListRow({
  icon,
  title,
  subtitle,
  onPress,
  tone = "green",
  trailing,
  first = false,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  tone?: "green" | "amber" | "clay" | "neutral" | "accent";
  trailing?: React.ReactNode;
  first?: boolean;
}) {
  const colors = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.listRow,
        {
          borderTopWidth: first ? 0 : StyleSheet.hairlineWidth * 2,
          borderTopColor: colors.line,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {icon ? <IconTile icon={icon} tone={tone} size={38} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <AppText weight="semibold" style={{ fontSize: 14.5, lineHeight: 20 }}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText style={{ color: colors.muted, fontSize: 12.5, lineHeight: 17 }}>{subtitle}</AppText>
        ) : null}
      </View>
      {trailing ?? (
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.muted} />
      )}
    </Pressable>
  );
}

export function DemoNotice({ children }: { children?: React.ReactNode }) {
  const colors = usePalette();
  if (!children) return null;
  return (
    <View style={[styles.notice, { backgroundColor: colors.surfaceAlt, borderColor: colors.line }]}>
      <MaterialCommunityIcons name="information-outline" size={16} color={colors.muted} style={{ marginTop: 1 }} />
      <AppText style={{ flex: 1, color: colors.muted, fontSize: 12, lineHeight: 18 }}>{children}</AppText>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Selection                                                           */
/* ------------------------------------------------------------------ */

export function ChipSelect({
  options,
  selected,
  onToggle,
  language,
}: {
  options: { value: string; label: Localized }[];
  selected: string[];
  onToggle: (value: string) => void;
  language: Language;
}) {
  const colors = usePalette();
  const shadow = useElevation();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((option) => {
        const isSelected = selected.includes(option.value);
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onToggle(option.value)}
            hitSlop={4}
            style={({ pressed }) => ({
              minHeight: 44,
              borderRadius: RADIUS.pill,
              paddingVertical: 10,
              paddingHorizontal: 16,
              borderWidth: 1,
              borderColor: isSelected ? colors.green : colors.line,
              backgroundColor: isSelected ? colors.green : colors.card,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              ...(isSelected ? shadow.green : shadow.subtle),
              opacity: pressed ? 0.86 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            {isSelected ? <MaterialCommunityIcons name="check" size={14} color={colors.onGreen} /> : null}
            <AppText
              weight={isSelected ? "semibold" : "medium"}
              style={{ fontSize: 13.5, color: isSelected ? colors.onGreen : colors.ink }}
            >
              {option.label[language]}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TabSwitcher({
  tabs,
  activeKey,
  onSelect,
}: {
  tabs: { key: string; label: string }[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  const colors = usePalette();
  const shadow = useElevation();
  return (
    <View style={[styles.tabTrack, { backgroundColor: colors.surfaceAlt, borderColor: colors.line }]}>
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(tab.key)}
            hitSlop={4}
            style={({ pressed }) => [
              styles.tab,
              active
                ? { backgroundColor: colors.card, borderColor: colors.line, ...shadow.card }
                : { backgroundColor: "transparent", borderColor: "transparent" },
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <AppText
              weight={active ? "semibold" : "medium"}
              numberOfLines={1}
              style={{ fontSize: 13, color: active ? colors.ink : colors.muted }}
            >
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleCard({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
  tone = "green",
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  tone?: "green" | "amber";
}) {
  const colors = usePalette();
  const soft = tone === "amber" ? colors.amberSoft : colors.greenSoft;
  const strong = tone === "amber" ? colors.amber : colors.green;
  return (
    <Card variant="default" style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
      <IconTile icon={icon} tone={value ? tone : "neutral"} />
      <View style={{ flex: 1, gap: 3 }}>
        <AppText weight="semibold" style={{ fontSize: 14.5, lineHeight: 20 }}>
          {title}
        </AppText>
        <AppText style={{ color: colors.muted, fontSize: 12.5, lineHeight: 17 }}>{subtitle}</AppText>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityState={{ checked: value }}
        trackColor={{ false: colors.lineStrong, true: soft }}
        thumbColor={value ? strong : colors.card}
        ios_backgroundColor={colors.lineStrong}
      />
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Empty and badges                                                    */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}) {
  const colors = usePalette();
  return (
    <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 26, paddingHorizontal: 12, gap: 12 }}>
      <View
        style={{
          width: 60,
          height: 60,
          borderRadius: 20,
          backgroundColor: colors.greenSoft,
          borderWidth: 1,
          borderColor: colors.line,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons name={icon} size={26} color={colors.green} />
      </View>
      <AppText weight="semibold" style={{ fontSize: 15.5, lineHeight: 21, textAlign: "center" }}>
        {title}
      </AppText>
      <AppText style={{ color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" }}>
        {body}
      </AppText>
      {action ? (
        <PrimaryButton title={action.label} onPress={action.onPress} style={{ alignSelf: "stretch", marginTop: 6 }} />
      ) : null}
    </View>
  );
}

export function PremiumBadge() {
  return (
    <Pill tone="amber" icon="star">
      Premium
    </Pill>
  );
}

export function ScoreChip({ score, size = "md" }: { score: number; size?: "sm" | "md" }) {
  const colors = usePalette();
  const tone = scoreTone(score);
  const tone_ =
    tone === "green"
      ? { bg: colors.greenSoft, fg: colors.green }
      : tone === "amber"
        ? { bg: colors.amberSoft, fg: colors.amberInk }
        : { bg: colors.claySoft, fg: colors.clayInk };
  const large = size === "md";
  return (
    <View
      style={{
        minWidth: large ? 46 : 38,
        paddingHorizontal: large ? 9 : 7,
        paddingVertical: large ? 6 : 4,
        borderRadius: 11,
        backgroundColor: tone_.bg,
        alignItems: "center",
      }}
    >
      <AppText
        style={{
          color: tone_.fg,
          fontFamily: scoreFamily("bold"),
          fontSize: large ? 18 : 15,
          lineHeight: large ? 21 : 18,
          letterSpacing: -0.4,
          fontVariant: ["tabular-nums"],
        }}
      >
        {Math.round(score)}
      </AppText>
    </View>
  );
}

/** Small import kept here so screens can type their own variants consistently. */
export type { CardVariant };

const styles = StyleSheet.create({
  primary: {
    minHeight: 50,
    borderRadius: RADIUS.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  secondary: {
    minHeight: 46,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  photoFrame: {
    width: 54,
    height: 54,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photo: { width: 46, height: 46 },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    minHeight: 56,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  tabTrack: {
    flexDirection: "row",
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
});


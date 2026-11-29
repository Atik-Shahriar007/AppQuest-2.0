import React, { useMemo } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type PressableProps,
  type ScrollViewProps,
  type StyleProp,
  type TextProps,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  categoryLabel,
  productBrand,
  productName,
  t,
} from "@/lib/nutriscan-data";
import type { Language, Localized, Product } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { trpc } from "@/lib/trpc";

const nutriScanMark = require("../assets/images/nutriscan-mark.png");

export type Palette = {
  paper: string;
  card: string;
  ink: string;
  green: string;
  greenSoft: string;
  onGreen: string;
  amber: string;
  amberSoft: string;
  amberInk: string;
  line: string;
  muted: string;
  clay: string;
  claySoft: string;
  clayInk: string;
  white: string;
  neutralSoft: string;
  photo: string;
  brandMark: string;
  cameraText: string;
};

const lightPalette: Palette = {
  paper: "#F6F8F5",
  card: "#FFFFFF",
  ink: "#182B24",
  green: "#176A4B",
  greenSoft: "#E6F3EB",
  onGreen: "#F5FBF6",
  amber: "#E5AA45",
  amberSoft: "#FFF3D9",
  amberInk: "#805915",
  line: "#E5EAE5",
  muted: "#718078",
  clay: "#C6534C",
  claySoft: "#FBE9E7",
  clayInk: "#873831",
  white: "#FFFFFF",
  neutralSoft: "#F0EEE8",
  photo: "#F4F5F0",
  brandMark: "#E9E5D9",
  cameraText: "#FFFFFF",
};

const darkPalette: Palette = {
  paper: "#111915",
  card: "#1C2721",
  ink: "#E8EFEA",
  green: "#83D6A4",
  greenSoft: "#233E31",
  onGreen: "#102018",
  amber: "#F2C36B",
  amberSoft: "#3B311F",
  amberInk: "#F1D18E",
  line: "#33443A",
  muted: "#A5B3AA",
  clay: "#FF8D7A",
  claySoft: "#422C2B",
  clayInk: "#FFB3A7",
  white: "#102018",
  neutralSoft: "#2A352F",
  photo: "#202E27",
  brandMark: "#34453B",
  cameraText: "#FFFFFF",
};

export function usePalette(): Palette {
  const { appearance } = useNutriScan();
  return appearance === "dark" ? darkPalette : lightPalette;
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    scrollContent: {
      width: "100%",
      maxWidth: 520,
      alignSelf: "center",
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 32,
      gap: 16,
    },
    staticContent: {
      width: "100%",
      maxWidth: 520,
      alignSelf: "center",
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 32,
    },
    header: { gap: 12 },
    brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    brandMark: {
      height: 32,
      width: 32,
      borderRadius: 8,
      backgroundColor: colors.brandMark,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
    },
    brandImage: {
      position: "absolute",
      width: 32,
      height: 32,
      borderRadius: 8,
    },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    leafDot: {
      height: 8,
      width: 8,
      borderRadius: 4,
      backgroundColor: colors.amber,
      position: "absolute",
      right: 6,
      top: 6,
      borderWidth: 1,
      borderColor: colors.card,
    },
    smallHeaderButton: {
      width: 36,
      height: 36,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    languageToggle: {
      minWidth: 40,
      height: 36,
      paddingHorizontal: 8,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    pageHeading: { gap: 4, marginTop: 0 },
    pageTitle: {
      fontSize: 24,
      lineHeight: 30,
      letterSpacing: 0,
      color: colors.ink,
    },
    pageSubtitle: { color: colors.muted, fontSize: 13, lineHeight: 20 },
    // Signature: the heavy rule of a printed nutrition-facts panel marks each section.
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderTopWidth: 3,
      borderTopColor: colors.ink,
      paddingTop: 8,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 10,
      padding: 16,
      gap: 12,
    },
    pill: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    primaryButton: {
      minHeight: 48,
      borderRadius: 8,
      backgroundColor: colors.green,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 16,
    },
    secondaryButton: {
      minHeight: 44,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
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
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    productPhotoFrame: {
      width: 56,
      height: 56,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    productPhoto: { width: 50, height: 50 },
    demoNotice: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
    },
    iconTile: {
      width: 24,
      height: 24,
      alignItems: "center",
      justifyContent: "center",
    },
  });

export function useUiStyles() {
  const colors = usePalette();
  return useMemo(() => createStyles(colors), [colors]);
}

export const fontFamily = (
  language: Language,
  weight: "regular" | "medium" | "semibold" | "bold" = "regular",
) => {
  if (language === "bn") {
    return weight === "bold"
      ? "NotoSansBengali_700Bold"
      : weight === "semibold"
        ? "NotoSansBengali_600SemiBold"
        : weight === "medium"
          ? "NotoSansBengali_500Medium"
          : "NotoSansBengali_400Regular";
  }
  return weight === "bold"
    ? "NotoSansBengali_700Bold"
    : weight === "semibold"
      ? "NotoSansBengali_600SemiBold"
      : weight === "medium"
        ? "NotoSansBengali_500Medium"
        : "NotoSansBengali_400Regular";
};

/**
 * Display face for headlines and big figures: Fraunces, a warm serif that reads like the printed
 * name on a pack. Bangla has no Fraunces glyphs, so it keeps Noto Sans Bengali, one step bolder.
 */
export const displayFamily = (language: Language, weight: "regular" | "medium" | "semibold" | "bold" = "semibold") =>
  language === "bn" ? "NotoSansBengali_700Bold" : weight === "bold" ? "Fraunces_700Bold" : "Fraunces_600SemiBold";

export function AppText({
  children,
  style,
  weight = "regular",
  display = false,
  ...props
}: TextProps & {
  weight?: "regular" | "medium" | "semibold" | "bold";
  /** Headline or big number: uses the display face. */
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
          fontFamily: display ? displayFamily(language, weight) : fontFamily(language, weight),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Screen({
  children,
  scroll = true,
  contentStyle,
  ...props
}: ViewProps & {
  scroll?: boolean;
  contentStyle?: ScrollViewProps["contentContainerStyle"];
}) {
  const styles = useUiStyles();
  const content = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, contentStyle]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.staticContent, contentStyle as object]}>
      {children}
    </View>
  );
  return (
    <SafeAreaView edges={["top"]} style={styles.safe} {...props}>
      {content}
    </SafeAreaView>
  );
}

/**
 * Top-right of every main screen: notifications and settings. Language and theme live at the
 * top of Settings, one tap away.
 */
function HeaderActions() {
  const { language } = useNutriScan();
  const colors = usePalette();
  const router = useRouter();
  const auth = useAuth();
  const notifications = trpc.me.notifications.useQuery(undefined, { enabled: Boolean(auth.session), staleTime: 60_000, refetchInterval: 60_000 });
  const unread = (notifications.data ?? []).filter((n) => !n.readAt).length;
  const en = language === "en";
  const button = (
    icon: keyof typeof MaterialCommunityIcons.glyphMap,
    label: string,
    onPress: () => void,
    dot = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
    >
      <MaterialCommunityIcons name={icon} size={22} color={colors.ink} />
      {dot ? (
        <View style={{ position: "absolute", top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.clay, borderWidth: 1.5, borderColor: colors.paper }} />
      ) : null}
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", marginRight: -8 }}>
      {button(
        "bell-outline",
        unread ? (en ? `Notifications, ${unread} unread` : `বিজ্ঞপ্তি, ${unread}টি না পড়া`) : en ? "Notifications" : "বিজ্ঞপ্তি",
        () => router.push("/account/notifications" as never),
        unread > 0,
      )}
      {button("cog-outline", en ? "Settings, language and theme" : "সেটিংস, ভাষা ও থিম", () => router.push("/account/settings"))}
    </View>
  );
}

export function PageHeader({
  title,
  subtitle,
  right,
  back,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  back?: () => void;
}) {
  const { language } = useNutriScan();
  const colors = usePalette();
  const styles = useUiStyles();
  if (back) {
    return (
      <View style={[styles.brandRow, { marginLeft: -8, minHeight: 44 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={language === "en" ? "Go back" : "ফিরে যান"}
          onPress={back}
          hitSlop={6}
          style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.72 : 1 }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color={colors.ink} />
        </Pressable>
        <AppText display weight="semibold" numberOfLines={1} style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>
          {title}
        </AppText>
        {right}
      </View>
    );
  }
  return (
    <View style={styles.header}>
      <View style={styles.brandRow}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={language === "en" ? "Go back" : "ফিরে যান"}
            onPress={back}
            hitSlop={6}
            style={({ pressed }) => [
              styles.backButton,
              { opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={19}
              color={colors.ink}
            />
          </Pressable>
        ) : null}
        <View style={styles.brandMark}>
          <Image
            source={nutriScanMark}
            resizeMode="cover"
            style={styles.brandImage}
          />
        </View>
        <View style={{ flex: 1, minWidth: 44 }}>
          <AppText weight="semibold" style={{ fontSize: 17 }}>
            {t(language, "brand")}
          </AppText>
        </View>
        {right ?? <HeaderActions />}
      </View>
      {title ? (
        <View style={styles.pageHeading}>
          <AppText display weight="semibold" style={styles.pageTitle}>
            {title}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

export function SectionHeading({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const colors = usePalette();
  const styles = useUiStyles();
  return (
    <View style={styles.sectionHeading}>
      <AppText display weight="semibold" style={{ fontSize: 18, lineHeight: 24, flex: 1 }}>
        {title}
      </AppText>
      {action && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action}
          onPress={onAction}
          hitSlop={6}
          style={({ pressed }) => ({
            minHeight: 44,
            paddingHorizontal: 8,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.68 : 1,
          })}
        >
          <AppText
            weight="semibold"
            style={{ color: colors.green, fontSize: 12 }}
          >
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Card({ children, style, ...props }: ViewProps) {
  const styles = useUiStyles();
  return (
    <View {...props} style={[styles.card, style]}>
      {children}
    </View>
  );
}

export function Pill({
  children,
  tone = "green",
  style,
}: {
  children: React.ReactNode;
  tone?: "green" | "amber" | "clay" | "neutral";
  style?: object;
}) {
  const colors = usePalette();
  const styles = useUiStyles();
  const tones = {
    green: { backgroundColor: colors.greenSoft, color: colors.green },
    amber: { backgroundColor: colors.amberSoft, color: colors.amberInk },
    clay: { backgroundColor: colors.claySoft, color: colors.clayInk },
    neutral: { backgroundColor: colors.neutralSoft, color: colors.muted },
  } as const;
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: tones[tone].backgroundColor },
        style,
      ]}
    >
      <AppText
        weight="medium"
        style={{ color: tones[tone].color, fontSize: 12 }}
      >
        {children}
      </AppText>
    </View>
  );
}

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
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  const styles = useUiStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryButton,
        { opacity: disabled ? 0.5 : pressed ? 0.86 : 1 },
        style,
      ]}
      {...props}
    >
      {icon ? (
        <MaterialCommunityIcons name={icon} size={18} color={colors.onGreen} />
      ) : null}
      <AppText
        weight="semibold"
        style={{ color: colors.onGreen, fontSize: 14 }}
      >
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
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  const styles = useUiStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(props.disabled) }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        { opacity: props.disabled ? 0.5 : pressed ? 0.84 : 1 },
        style,
      ]}
      {...props}
    >
      {icon ? (
        <MaterialCommunityIcons name={icon} size={17} color={colors.green} />
      ) : null}
      <AppText weight="semibold" style={{ color: colors.green, fontSize: 13 }}>
        {title}
      </AppText>
    </Pressable>
  );
}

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
  const styles = useUiStyles();
  const tint = colors.photo;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${productName(product, language)}, ${productBrand(product, language)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.productRow,
        { opacity: pressed ? 0.86 : 1 },
      ]}
    >
      <View style={[styles.productPhotoFrame, { backgroundColor: tint }]}>
        <Image
          source={product.image}
          resizeMode="contain"
          style={styles.productPhoto}
        />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <AppText
          weight="semibold"
          numberOfLines={2}
          style={{ fontSize: 13, lineHeight: 18 }}
        >
          {productName(product, language)}
        </AppText>
        <AppText style={{ color: colors.muted, fontSize: 12, lineHeight: 16 }}>
          {productBrand(product, language)} ·{" "}
          {categoryLabel(product.category, language)}
        </AppText>
      </View>
      {aside ?? (
        <MaterialCommunityIcons
          name="chevron-right"
          size={20}
          color={colors.muted}
        />
      )}
    </Pressable>
  );
}

export function DemoNotice({ children }: { children?: React.ReactNode }) {
  const colors = usePalette();
  const styles = useUiStyles();
  if (!children) return null;
  return (
    <View style={styles.demoNotice}>
      <MaterialCommunityIcons
        name="information-outline"
        size={16}
        color={colors.muted}
        style={{ marginTop: 1 }}
      />
      <AppText
        style={{
          flex: 1,
          color: colors.muted,
          fontSize: 12,
          lineHeight: 18,
        }}
      >
        {children}
      </AppText>
    </View>
  );
}

export function IconTile({
  icon,
  tone = "green",
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  tone?: "green" | "amber" | "clay";
}) {
  const colors = usePalette();
  const styles = useUiStyles();
  const color =
    tone === "amber"
      ? colors.amberInk
      : tone === "clay"
        ? colors.clay
        : colors.green;
  return (
    <View style={styles.iconTile}>
      <MaterialCommunityIcons name={icon} size={20} color={color} />
    </View>
  );
}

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
            style={({ pressed }) => ({
              minHeight: 36,
              borderRadius: 6,
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderWidth: 1,
              borderColor: isSelected ? colors.green : colors.line,
              backgroundColor: isSelected ? colors.greenSoft : colors.card,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.84 : 1,
            })}
          >
            <AppText
              weight={isSelected ? "semibold" : "medium"}
              style={{
                fontSize: 13,
                color: isSelected ? colors.green : colors.ink,
              }}
            >
              {option.label[language]}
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
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  tone?: "green" | "amber";
}) {
  const colors = usePalette();
  const activeBg = tone === "amber" ? colors.amberSoft : colors.greenSoft;
  const activeColor = tone === "amber" ? colors.amber : colors.green;
  return (
    <Card
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}
    >
      <MaterialCommunityIcons name={icon} size={20} color={value ? activeColor : colors.muted} />
      <View style={{ flex: 1, gap: 4 }}>
        <AppText weight="semibold" style={{ fontSize: 14 }}>
          {title}
        </AppText>
        <AppText style={{ color: colors.muted, fontSize: 12, lineHeight: 16 }}>
          {subtitle}
        </AppText>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityState={{ checked: value }}
        trackColor={{ false: colors.line, true: activeBg }}
        thumbColor={value ? activeColor : colors.muted}
      />
    </Card>
  );
}

export function ScoreRing({
  score,
  size = 90,
  showLabel = false,
}: {
  score: number;
  size?: number;
  showLabel?: boolean;
}) {
  const colors = usePalette();
  const ringColor =
    score >= 60 ? colors.green : score >= 40 ? colors.amber : colors.clay;
  const category =
    score >= 80
      ? "Excellent"
      : score >= 60
        ? "Good"
        : score >= 40
          ? "Moderate"
          : "Low";
  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 7,
          borderColor: ringColor,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.card,
        }}
      >
        <AppText display
          weight="semibold"
          style={{
            fontSize: Math.round(size * 0.28),
            lineHeight: Math.round(size * 0.34),
            color: ringColor,
            fontVariant: ["tabular-nums"],
          }}
        >
          {score}
        </AppText>
        <AppText
          style={{
            fontSize: 12,
            color: colors.muted,
            fontVariant: ["tabular-nums"],
          }}
        >
          /100
        </AppText>
      </View>
      {showLabel ? (
        <AppText weight="semibold" style={{ fontSize: 12, color: ringColor }}>
          {category}
        </AppText>
      ) : null}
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
  const { appearance } = useNutriScan();
  const activeBg = appearance === "dark" ? colors.card : colors.white;
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: colors.neutralSoft,
        borderRadius: 8,
        padding: 3,
        gap: 4,
      }}
    >
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(tab.key)}
            style={({ pressed }) => [
              {
                flex: 1,
                minHeight: 38,
                borderRadius: 6,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 12,
                opacity: pressed ? 0.85 : 1,
              },
              active
                ? {
                    backgroundColor: activeBg,
                    borderWidth: 1,
                    borderColor: colors.line,
                  }
                : null,
            ]}
          >
            <AppText
              weight={active ? "semibold" : "medium"}
              style={{
                fontSize: 13,
                color: active ? colors.ink : colors.muted,
              }}
            >
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}) {
  const colors = usePalette();
  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 20,
        paddingHorizontal: 16,
        gap: 12,
      }}
    >
      <MaterialCommunityIcons name={icon} size={28} color={colors.muted} />
      <AppText weight="semibold" style={{ fontSize: 14, textAlign: "center" }}>
        {title}
      </AppText>
      <AppText
        style={{
          color: colors.muted,
          fontSize: 12,
          textAlign: "center",
          lineHeight: 18,
        }}
      >
        {body}
      </AppText>
      {action ? (
        <PrimaryButton
          title={action.label}
          onPress={action.onPress}
          style={{ marginTop: 4, alignSelf: "stretch" }}
        />
      ) : null}
    </View>
  );
}

export function PremiumBadge() {
  const colors = usePalette();
  return (
    <Pill tone="amber">
      <MaterialCommunityIcons name="star" size={11} color={colors.amberInk} />{" "}
      Premium
    </Pill>
  );
}

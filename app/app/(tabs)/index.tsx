import { useEffect, useMemo } from "react";
import { AISLE_LABEL } from "@/lib/nutrition-utils";
import { Image, Linking, Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import {
  AppText,
  Card,
  Glow,
  GradientPanel,
  PageHeader,
  Screen,
  ScoreChip,
  SectionHeading,
  scoreFamily,
  useElevation,
  useGradients,
  usePalette,
} from "@/components/nutriscan-ui";
import { RADIUS } from "@/lib/design/tokens";
import {
  filterProductsByChildSafe,
  filterProductsByHalal,
  productById,
  productName,
  products,
  t,
  useCatalogVersion,
  type Category,
  type Product,
} from "@/lib/nutriscan-data";
import { placeholderImage } from "@/lib/product-images";
import { dailyTips } from "@/lib/nutrifacts";
import { useNutriScan } from "@/lib/nutriscan-state";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

const CATEGORY_ICON: Record<Category, IconName> = {
  food: "food-apple-outline",
  personalCare: "bottle-tonic-outline",
  household: "spray-bottle",
};

const enter = (i: number) => FadeInDown.delay(50 + i * 60).duration(420);

export default function HomeScreen() {
  const router = useRouter();
  const { language, halalMode, childSafeMode, history } = useNutriScan();
  const palette = usePalette();
  const en = language === "en";

  const catalogVersion = useCatalogVersion();
  const visibleProducts = useMemo(
    () =>
      filterProductsByChildSafe(filterProductsByHalal(products, halalMode), childSafeMode).filter(
        (p) => p.community !== "pending",
      ),
    // catalogVersion: community products arrive after the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [halalMode, childSafeMode, catalogVersion],
  );
  const recentProducts = useMemo(
    () =>
      history
        .slice(0, 6)
        .map((entry) => productById(entry.productId))
        .filter((p): p is NonNullable<typeof p> => p !== undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, catalogVersion],
  );

  const bestPerAisle = useMemo(() => {
    const best = new Map<string, Product>();
    for (const p of visibleProducts) {
      const g = p.catalog?.group;
      if (p.category !== "food" || p.score === undefined || !g) continue;
      const cur = best.get(g);
      if (!cur || (cur.score ?? 0) < p.score) best.set(g, p);
    }
    return [...best.values()].sort((x, y) => (y.score ?? 0) - (x.score ?? 0));
  }, [visibleProducts]);

  const heroPacks = useMemo(
    () => bestPerAisle.filter((p) => p.image !== placeholderImage).slice(0, 3),
    [bestPerAisle],
  );

  const tip = dailyTips[0];
  const categories: Category[] = ["food", "personalCare", "household"];
  const openProduct = (id: string) => router.push({ pathname: "/product/[id]", params: { id } });
  const count = visibleProducts.length;
  const scored = visibleProducts.filter((p) => p.score !== undefined).length;
  const averageScore = useMemo(() => {
    const list = visibleProducts.filter((p) => p.category === "food" && p.score !== undefined);
    if (!list.length) return 0;
    return Math.round(list.reduce((sum, p) => sum + (p.score ?? 0), 0) / list.length);
  }, [visibleProducts]);

  return (
    <Screen contentStyle={{ gap: 22 }}>
      <PageHeader title="" />

      <Animated.View entering={enter(0)}>
        <Hero
          en={en}
          count={scored}
          packs={heroPacks}
          onScan={() => router.push("/scan")}
          onOpen={openProduct}
        />
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en ? "Search products" : "পণ্য খুঁজুন"}
          onPress={() => router.push("/(tabs)/discover")}
          style={({ pressed }) => ({
            minHeight: 56,
            borderRadius: RADIUS.lg,
            backgroundColor: palette.card,
            borderWidth: 1,
            borderColor: palette.line,
            paddingHorizontal: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            opacity: pressed ? 0.88 : 1,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          })}
        >
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              backgroundColor: palette.greenSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons name="magnify" size={19} color={palette.green} />
          </View>
          <AppText style={{ flex: 1, color: palette.muted, fontSize: 14.5 }}>
            {en ? `Search ${count} products` : `${count}টি পণ্য খুঁজুন`}
          </AppText>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: RADIUS.pill,
              backgroundColor: palette.surfaceAlt,
            }}
          >
            <MaterialCommunityIcons name="tune-variant" size={14} color={palette.ink} />
            <AppText weight="semibold" style={{ color: palette.ink, fontSize: 11.5 }}>
              {en ? "Filters" : "ফিল্টার"}
            </AppText>
          </View>
        </Pressable>
      </Animated.View>

      <Animated.View entering={enter(2)} style={{ flexDirection: "row", gap: 10 }}>
        {categories.map((category) => {
          const n = visibleProducts.filter((p) => p.category === category).length;
          const label =
            category === "food"
              ? t(language, "food")
              : category === "personalCare"
                ? t(language, "personalCare")
                : t(language, "household");
          const tone =
            category === "food"
              ? palette.greenSoft
              : category === "personalCare"
                ? palette.accentSoft
                : palette.amberSoft;
          const ink =
            category === "food"
              ? palette.green
              : category === "personalCare"
                ? palette.accentInk
                : palette.amberInk;
          return (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${n}`}
              onPress={() => router.push({ pathname: "/(tabs)/discover", params: { category } })}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 108,
                borderRadius: RADIUS.xl,
                padding: 12,
                backgroundColor: palette.card,
                borderWidth: 1,
                borderColor: palette.line,
                justifyContent: "space-between",
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 13,
                  backgroundColor: tone,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MaterialCommunityIcons name={CATEGORY_ICON[category]} size={19} color={ink} />
              </View>
              <View style={{ gap: 2 }}>
                <AppText weight="semibold" numberOfLines={1} style={{ fontSize: 12.5 }}>
                  {label}
                </AppText>
                <AppText
                  style={{ fontSize: 11.5, color: palette.muted, fontVariant: ["tabular-nums"] }}
                  numberOfLines={1}
                >
                  {en ? `${n} products` : `${n}টি পণ্য`}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </Animated.View>

      <Animated.View entering={enter(3)} style={{ gap: 12 }}>
        <SectionHeading
          title={en ? "Best in each aisle" : "প্রতিটি তাকের সেরা"}
          action={t(language, "seeAll")}
          onAction={() => router.push("/(tabs)/discover")}
        />
        {bestPerAisle.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 12, paddingRight: 6, paddingVertical: 2 }}
            style={{ marginHorizontal: -2 }}
          >
            {bestPerAisle.slice(0, 10).map((p) => (
              <AisleCard key={p.id} product={p} en={en} onPress={() => openProduct(p.id)} />
            ))}
          </ScrollView>
        ) : (
          <Card style={{ gap: 10, alignItems: "center", paddingVertical: 24 }}>
            <MaterialCommunityIcons name="shield-off-outline" size={26} color={palette.muted} />
            <AppText style={{ fontSize: 13.5, textAlign: "center" }}>
              {t(language, "halalEmptyBody")}
            </AppText>
            <SecondaryLink
              label={t(language, "turnOffHalalMode")}
              onPress={() => router.push("/(tabs)/profile")}
            />
          </Card>
        )}
      </Animated.View>

      {recentProducts.length ? (
        <Animated.View entering={enter(4)} style={{ gap: 12 }}>
          <SectionHeading
            title={t(language, "recentScans")}
            action={t(language, "seeAll")}
            onAction={() => router.push("/(tabs)/history")}
          />
          <Card style={{ paddingVertical: 2, paddingHorizontal: 14, gap: 0 }}>
            {recentProducts.slice(0, 4).map((p, i) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={productName(p, language)}
                onPress={() => openProduct(p.id)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 11,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: palette.line,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <View
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    backgroundColor: palette.photo,
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  <Image source={p.image} resizeMode="contain" style={{ width: 38, height: 38 }} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText weight="semibold" numberOfLines={1} style={{ fontSize: 14 }}>
                    {productName(p, language)}
                  </AppText>
                  <AppText numberOfLines={1} style={{ fontSize: 12, color: palette.muted }}>
                    {p.brand[language]}
                  </AppText>
                </View>
                {p.category === "food" && p.score !== undefined ? (
                  <ScoreChip score={p.score} size="sm" />
                ) : (
                  <MaterialCommunityIcons name="chevron-right" size={18} color={palette.muted} />
                )}
              </Pressable>
            ))}
          </Card>
        </Animated.View>
      ) : null}

      <Animated.View entering={enter(5)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en ? "Ask Nouri" : "নৌরিকে জিজ্ঞেস করুন"}
          onPress={() => router.push("/(tabs)/nouri")}
          style={({ pressed }) => ({
            borderRadius: RADIUS.xl,
            padding: 16,
            gap: 13,
            backgroundColor: palette.card,
            borderWidth: 1,
            borderColor: palette.line,
            opacity: pressed ? 0.92 : 1,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          })}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 15,
                backgroundColor: palette.green,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MaterialCommunityIcons name="chat-processing-outline" size={21} color={palette.onGreen} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText display weight="semibold" style={{ fontSize: 17, lineHeight: 23 }}>
                {en ? "Ask Nouri" : "নৌরিকে জিজ্ঞেস করুন"}
              </AppText>
              <AppText style={{ fontSize: 12.5, color: palette.muted, lineHeight: 17 }}>
                {en ? "Answers straight from the labels" : "সরাসরি লেবেল থেকে উত্তর"}
              </AppText>
            </View>
            <MaterialCommunityIcons name="arrow-right" size={20} color={palette.green} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            {(
              en
                ? ["Which juice has the least sugar?", "Best chanachur for kids"]
                : ["কোন জুসে চিনি সবচেয়ে কম?", "শিশুদের জন্য সেরা চানাচুর"]
            ).map((q) => (
              <View
                key={q}
                style={{
                  borderRadius: RADIUS.pill,
                  paddingHorizontal: 11,
                  paddingVertical: 7,
                  backgroundColor: palette.surfaceAlt,
                  borderWidth: 1,
                  borderColor: palette.line,
                }}
              >
                <AppText style={{ fontSize: 11.5, color: palette.ink }}>{q}</AppText>
              </View>
            ))}
          </View>
        </Pressable>
      </Animated.View>

      <Animated.View
        entering={enter(6)}
        style={{
          borderRadius: RADIUS.xl,
          padding: 15,
          gap: 8,
          backgroundColor: palette.amberSoft,
          borderWidth: 1,
          borderColor: palette.line,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <MaterialCommunityIcons name="lightbulb-on-outline" size={17} color={palette.amberInk} />
          <AppText weight="semibold" style={{ flex: 1, fontSize: 11.5, color: palette.amberInk }}>
            {en ? "TIP OF THE DAY" : "আজকের টিপ"}
          </AppText>
          <Pressable
            accessibilityRole="link"
            hitSlop={8}
            onPress={() => router.push("/account/tips" as never)}
          >
            <AppText weight="semibold" style={{ fontSize: 11.5, color: palette.amberInk }}>
              {t(language, "seeAll")}
            </AppText>
          </Pressable>
        </View>
        <AppText display weight="semibold" style={{ fontSize: 17, lineHeight: 23 }}>
          {tip.title[language]}
        </AppText>
        <AppText style={{ fontSize: 13.5, lineHeight: 20 }}>{tip.body[language]}</AppText>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(tip.sourceUrl)}
          style={({ pressed }) => ({
            minHeight: 32,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            alignSelf: "flex-start",
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <MaterialCommunityIcons name="open-in-new" size={13} color={palette.amberInk} />
          <AppText weight="medium" style={{ color: palette.amberInk, fontSize: 11.5 }}>
            {tip.sourceTitle}
          </AppText>
        </Pressable>
      </Animated.View>

      <AppText style={{ color: palette.muted, fontSize: 11.5, lineHeight: 17, textAlign: "center" }}>
        {en
          ? `${scored} packs scored · average ${averageScore}/100 · estimates from printed panels`
          : `${scored}টি প্যাকের স্কোর · গড় ${averageScore}/১০০ · লেবেল থেকে আনুমানিক`}
      </AppText>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function Hero({
  en,
  count,
  packs,
  onScan,
  onOpen,
}: {
  en: boolean;
  count: number;
  packs: Product[];
  onScan: () => void;
  onOpen: (id: string) => void;
}) {
  const palette = usePalette();
  const gradients = useGradients();
  const shadow = useElevation();

  return (
    <GradientPanel
      colors={gradients.hero}
      radius={RADIUS.xxl}
      style={{ ...shadow.raised, minHeight: 260 }}
    >
      <Glow color={gradients.heroGlow} size={300} style={{ top: -120, right: -110 }} />
      <Glow color={palette.heroBorder} size={220} style={{ bottom: -110, left: -70 }} />
      <View style={{ flexDirection: "row", padding: 18, gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 12, justifyContent: "space-between" }}>
          <View style={{ gap: 9 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
              <PulseDot />
              <AppText weight="semibold" style={{ fontSize: 11.5, color: palette.heroMuted }}>
                {en ? `${count} packs scored` : `${count}টি প্যাকের স্কোর`}
              </AppText>
            </View>
            <AppText
              display
              weight="bold"
              style={{
                fontSize: en ? 27 : 23,
                lineHeight: en ? 31 : 36,
                letterSpacing: en ? -0.7 : 0,
                color: palette.heroInk,
              }}
            >
              {en ? "Know what you eat, before you buy" : "কেনার আগে জেনে নিন কী খাচ্ছেন"}
            </AppText>
            <AppText
              style={{
                fontSize: 13,
                lineHeight: 19,
                color: palette.heroMuted,
              }}
            >
              {en
                ? "A 0–100 score, the additives behind it, and a better pick on the same shelf."
                : "০–১০০ স্কোর, পেছনের উপাদান আর একই তাকের ভালো বিকল্প।"}
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={en ? "Scan a barcode" : "বারকোড স্ক্যান করুন"}
            onPress={onScan}
            style={({ pressed }) => ({
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              minHeight: 46,
              paddingHorizontal: 16,
              borderRadius: RADIUS.lg,
              backgroundColor: palette.heroSurface,
              opacity: pressed ? 0.92 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
              ...shadow.card,
            })}
          >
            <MaterialCommunityIcons name="barcode-scan" size={18} color={palette.green} />
            <AppText weight="semibold" style={{ fontSize: 14, color: palette.green }}>
              {en ? "Scan a barcode" : "বারকোড স্ক্যান"}
            </AppText>
            <MaterialCommunityIcons name="arrow-right" size={16} color={palette.green} />
          </Pressable>
        </View>

        <PackStack packs={packs} onOpen={onOpen} photo={palette.photo} />
      </View>
    </GradientPanel>
  );
}

/** Three packs fanned out, the front one under a sweeping scan line. */
function PackStack({
  packs,
  onOpen,
  photo,
}: {
  packs: Product[];
  onOpen: (id: string) => void;
  photo: string;
}) {
  const palette = usePalette();
  const beam = useSharedValue(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    beam.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }),
        withDelay(280, withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.quad) })),
      ),
      -1,
    );
  }, [beam, reduced]);

  const beamStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: 8 + beam.value * 100 }],
  }));

  if (!packs.length) return null;
  const [front, ...back] = packs;
  const W = 86;
  const H = 118;

  return (
    <View style={{ width: 116, height: 190, alignSelf: "center" }} accessibilityElementsHidden>
      {back.map((p, i) => (
        <View
          key={p.id}
          style={{
            position: "absolute",
            top: i ? 8 : 46,
            left: i ? 40 : -12,
            width: W - 18,
            height: H - 26,
            borderRadius: 14,
            backgroundColor: palette.heroSurface,
            alignItems: "center",
            justifyContent: "center",
            opacity: 0.9,
            transform: [{ rotate: i ? "10deg" : "-13deg" }],
          }}
        >
          <Image source={p.image} resizeMode="contain" style={{ width: W - 30, height: H - 42 }} />
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={front.name.en}
        onPress={() => onOpen(front.id)}
        style={{
          position: "absolute",
          top: 26,
          left: 14,
          width: W,
          height: H,
          borderRadius: 18,
          backgroundColor: palette.heroSurface,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          shadowColor: "#000",
          shadowOpacity: 0.28,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          elevation: 9,
        }}
      >
        <Image source={front.image} resizeMode="contain" style={{ width: W - 14, height: H - 14 }} />
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: 0,
              left: 6,
              right: 6,
              height: 2,
              borderRadius: 1,
              backgroundColor: palette.heroAccent,
              opacity: 0.9,
            },
            beamStyle,
          ]}
        />
      </Pressable>
      {front.score !== undefined ? (
        <View
          style={{
            position: "absolute",
            top: 132,
            left: 62,
            minWidth: 54,
            paddingHorizontal: 9,
            paddingVertical: 5,
            borderRadius: 13,
            backgroundColor: palette.heroSurface,
            alignItems: "center",
            shadowColor: "#000",
            shadowOpacity: 0.22,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 5 },
            elevation: 7,
          }}
        >
          <AppText
            style={{
              fontSize: 20,
              lineHeight: 23,
              color: palette.green,
              fontFamily: scoreFamily("heavy"),
              letterSpacing: -0.6,
              fontVariant: ["tabular-nums"],
            }}
          >
            {Math.round(front.score)}
          </AppText>
          <AppText style={{ fontSize: 9.5, color: palette.muted }}>/100</AppText>
        </View>
      ) : null}
    </View>
  );
}

function PulseDot() {
  const palette = usePalette();
  const v = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    v.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) }), -1);
  }, [v, reduced]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - v.value),
    transform: [{ scale: 1 + v.value * 1.7 }],
  }));
  return (
    <View style={{ width: 9, height: 9, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        style={[
          { position: "absolute", width: 9, height: 9, borderRadius: 5, backgroundColor: palette.heroAccent },
          ring,
        ]}
      />
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: palette.heroAccent }} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function SecondaryLink({ label, onPress }: { label: string; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: palette.line,
        backgroundColor: palette.card,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <AppText weight="semibold" style={{ color: palette.green, fontSize: 13 }}>
        {label}
      </AppText>
    </Pressable>
  );
}

function AisleCard({
  product,
  en,
  onPress,
}: {
  product: Product;
  en: boolean;
  onPress: () => void;
}) {
  const palette = usePalette();
  const gradients = useGradients();
  const shadow = useElevation();
  const language = en ? "en" : "bn";
  const group = product.catalog?.group ?? "";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${productName(product, language)}, ${product.score}`}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 158,
        borderRadius: RADIUS.xl,
        backgroundColor: palette.card,
        borderWidth: 1,
        borderColor: palette.line,
        overflow: "hidden",
        transform: [{ scale: pressed ? 0.975 : 1 }],
        ...shadow.card,
      })}
    >
      <View style={{ height: 124, backgroundColor: palette.photo, overflow: "hidden" }}>
        <GradientPanel
          colors={gradients.cardSheen}
          radius={0}
          style={{ position: "absolute", left: 0, right: 0, top: 0, height: 60 }}
        />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Image source={product.image} resizeMode="contain" style={{ width: 86, height: 86 }} />
        </View>
        <View style={{ position: "absolute", top: 10, right: 10 }}>
          <ScoreChip score={product.score ?? 0} size="sm" />
        </View>
      </View>
      <View style={{ padding: 12, gap: 4 }}>
        <AppText
          weight="semibold"
          numberOfLines={1}
          style={{ fontSize: 10, lineHeight: 13, letterSpacing: 0.6, color: palette.muted }}
        >
          {(AISLE_LABEL[group]?.[language] ?? group).toUpperCase()}
        </AppText>
        <AppText
          weight="semibold"
          numberOfLines={2}
          style={{ fontSize: 13, lineHeight: 18, minHeight: 36 }}
        >
          {productName(product, language)}
        </AppText>
      </View>
    </Pressable>
  );
}

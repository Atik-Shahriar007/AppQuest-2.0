import { useEffect, useMemo } from "react";
import { AISLE_LABEL } from "@/lib/nutrition-utils";
import { Image, Linking, Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import {
  AppText,
  PageHeader,
  Screen,
  SectionHeading,
  SecondaryButton,
  usePalette,
  type Palette,
} from "@/components/nutriscan-ui";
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

const scoreColor = (palette: Palette, score: number) =>
  score >= 60 ? palette.green : score >= 40 ? palette.amberInk : palette.clay;
const scoreSoft = (palette: Palette, score: number) =>
  score >= 60 ? palette.greenSoft : score >= 40 ? palette.amberSoft : palette.claySoft;

/** Staggered entrance for each block on the page. */
const enter = (i: number) => FadeInDown.delay(60 + i * 70).duration(420);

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

  // Three real pack photos for the hero, best first.
  const heroPacks = useMemo(
    () => bestPerAisle.filter((p) => p.image !== placeholderImage).slice(0, 3),
    [bestPerAisle],
  );

  const tip = dailyTips[0];
  const categories: Category[] = ["food", "personalCare", "household"];
  const openProduct = (id: string) => router.push({ pathname: "/product/[id]", params: { id } });
  const count = visibleProducts.length;

  return (
    <Screen contentStyle={{ gap: 28 }}>
      <PageHeader title="" />

      <Animated.View entering={enter(0)}>
        <Hero
          en={en}
          count={visibleProducts.filter((p) => p.score !== undefined).length}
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
            minHeight: 52,
            marginTop: -8,
            borderRadius: 12,
            backgroundColor: palette.card,
            borderWidth: 1,
            borderColor: palette.line,
            paddingHorizontal: 16,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <MaterialCommunityIcons name="magnify" size={20} color={palette.muted} />
          <AppText style={{ flex: 1, color: palette.muted, fontSize: 15 }}>
            {en ? `Search ${count} products` : `${count}টি পণ্য খুঁজুন`}
          </AppText>
          <MaterialCommunityIcons name="tune-variant" size={18} color={palette.muted} />
        </Pressable>
      </Animated.View>

      <Animated.View entering={enter(2)} style={{ flexDirection: "row", gap: 12 }}>
        {categories.map((category) => {
          const n = visibleProducts.filter((p) => p.category === category).length;
          const label =
            category === "food"
              ? t(language, "food")
              : category === "personalCare"
                ? t(language, "personalCare")
                : t(language, "household");
          return (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${n}`}
              onPress={() => router.push({ pathname: "/(tabs)/discover", params: { category } })}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 96,
                borderRadius: 14,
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
                  borderRadius: 10,
                  backgroundColor: palette.greenSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MaterialCommunityIcons name={CATEGORY_ICON[category]} size={20} color={palette.green} />
              </View>
              <View style={{ gap: 2 }}>
                <AppText weight="semibold" numberOfLines={1} style={{ fontSize: 13 }}>
                  {label}
                </AppText>
                <AppText style={{ fontSize: 12, color: palette.muted, fontVariant: ["tabular-nums"] }}>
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
            contentContainerStyle={{ gap: 12, paddingRight: 4 }}
            style={{ marginHorizontal: -4 }}
          >
            {bestPerAisle.slice(0, 10).map((p) => (
              <AisleCard key={p.id} product={p} en={en} onPress={() => openProduct(p.id)} />
            ))}
          </ScrollView>
        ) : (
          <View style={{ paddingVertical: 12, gap: 8 }}>
            <AppText style={{ fontSize: 14 }}>{t(language, "halalEmptyBody")}</AppText>
            <SecondaryButton title={t(language, "turnOffHalalMode")} onPress={() => router.push("/(tabs)/profile")} />
          </View>
        )}
      </Animated.View>

      {recentProducts.length ? (
        <Animated.View entering={enter(4)} style={{ gap: 12 }}>
          <SectionHeading
            title={t(language, "recentScans")}
            action={t(language, "seeAll")}
            onAction={() => router.push("/(tabs)/history")}
          />
          <View style={{ borderRadius: 14, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line }}>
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
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: palette.line,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: palette.photo, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                  <Image source={p.image} resizeMode="contain" style={{ width: 40, height: 40 }} />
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
                  <ScoreChip score={p.score} />
                ) : (
                  <MaterialCommunityIcons name="chevron-right" size={18} color={palette.muted} />
                )}
              </Pressable>
            ))}
          </View>
        </Animated.View>
      ) : null}

      <Animated.View entering={enter(5)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en ? "Ask Nouri" : "নৌরিকে জিজ্ঞেস করুন"}
          onPress={() => router.push("/(tabs)/nouri")}
          style={({ pressed }) => ({
            borderRadius: 16,
            padding: 16,
            gap: 12,
            backgroundColor: palette.card,
            borderWidth: 1,
            borderColor: palette.line,
            opacity: pressed ? 0.9 : 1,
          })}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: palette.green, alignItems: "center", justifyContent: "center" }}>
              <MaterialCommunityIcons name="chat-processing-outline" size={20} color={palette.card} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText display weight="semibold" style={{ fontSize: 17 }}>
                {en ? "Ask Nouri" : "নৌরিকে জিজ্ঞেস করুন"}
              </AppText>
              <AppText style={{ fontSize: 13, color: palette.muted }}>
                {en ? "Answers straight from the labels" : "সরাসরি লেবেল থেকে উত্তর"}
              </AppText>
            </View>
            <MaterialCommunityIcons name="arrow-right" size={20} color={palette.green} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(en
              ? ["Which juice has the least sugar?", "Best chanachur for kids"]
              : ["কোন জুসে চিনি সবচেয়ে কম?", "শিশুদের জন্য সেরা চানাচুর"]
            ).map((q) => (
              <View key={q} style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: palette.photo }}>
                <AppText style={{ fontSize: 12, color: palette.ink }}>{q}</AppText>
              </View>
            ))}
          </View>
        </Pressable>
      </Animated.View>

      <Animated.View
        entering={enter(6)}
        style={{ borderRadius: 16, padding: 16, gap: 8, backgroundColor: palette.amberSoft }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <MaterialCommunityIcons name="lightbulb-on-outline" size={18} color={palette.amberInk} />
          <AppText weight="semibold" style={{ flex: 1, fontSize: 12, color: palette.amberInk }}>
            {en ? "Tip of the day" : "আজকের টিপ"}
          </AppText>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push("/account/tips" as never)}>
            <AppText weight="medium" style={{ fontSize: 12, color: palette.amberInk }}>
              {t(language, "seeAll")}
            </AppText>
          </Pressable>
        </View>
        <AppText display weight="semibold" style={{ fontSize: 17, lineHeight: 23 }}>
          {tip.title[language]}
        </AppText>
        <AppText style={{ fontSize: 14, lineHeight: 21 }}>{tip.body[language]}</AppText>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(tip.sourceUrl)}
          style={({ pressed }) => ({ minHeight: 32, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", opacity: pressed ? 0.72 : 1 })}
        >
          <MaterialCommunityIcons name="open-in-new" size={14} color={palette.amberInk} />
          <AppText weight="medium" style={{ color: palette.amberInk, fontSize: 12 }}>
            {tip.sourceTitle}
          </AppText>
        </Pressable>
      </Animated.View>
    </Screen>
  );
}

/** Deep green panel with the headline, the scan action and three real packs under a moving scan line. */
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
  return (
    <View style={{ borderRadius: 20, overflow: "hidden", minHeight: 248 }}>
      <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="heroBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#1E7A55" />
            <Stop offset="1" stopColor="#0E3F2C" />
          </LinearGradient>
          <RadialGradient id="heroGlow" cx="85%" cy="40%" r="60%">
            <Stop offset="0" stopColor="#E5AA45" stopOpacity="0.28" />
            <Stop offset="1" stopColor="#E5AA45" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#heroBg)" />
        <Rect width="100%" height="100%" fill="url(#heroGlow)" />
        <Circle cx="92%" cy="105%" r="90" fill="#FFFFFF" fillOpacity="0.05" />
        <Circle cx="70%" cy="-10%" r="60" fill="#FFFFFF" fillOpacity="0.04" />
      </Svg>

      <View style={{ flexDirection: "row", padding: 20, gap: 12 }}>
        <View style={{ flex: 1, gap: 12, justifyContent: "space-between" }}>
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <PulseDot />
              <AppText weight="medium" style={{ fontSize: 12, color: "#CFE9DA" }}>
                {en ? `${count} packs scored` : `${count}টি প্যাকের স্কোর`}
              </AppText>
            </View>
            <AppText display weight="semibold" style={{ fontSize: 25, lineHeight: 30, color: "#FFFFFF" }}>
              {en ? "Check the pack before you buy" : "কেনার আগে প্যাকেট যাচাই করুন"}
            </AppText>
            <AppText style={{ fontSize: 13, lineHeight: 19, color: "#CFE9DA" }}>
              {en ? "A 0 to 100 score, the additives and a better pick" : "০ থেকে ১০০ স্কোর, অ্যাডিটিভ আর ভালো বিকল্প"}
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
              minHeight: 44,
              paddingHorizontal: 16,
              borderRadius: 12,
              backgroundColor: "#FFFFFF",
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <MaterialCommunityIcons name="barcode-scan" size={18} color="#176A4B" />
            <AppText weight="semibold" style={{ fontSize: 14, color: "#176A4B" }}>
              {en ? "Scan a barcode" : "বারকোড স্ক্যান"}
            </AppText>
          </Pressable>
        </View>

        <PackStack packs={packs} onOpen={onOpen} photo={palette.photo} />
      </View>
    </View>
  );
}

/** Three packs fanned out, the front one under a sweeping scan line. */
function PackStack({ packs, onOpen, photo }: { packs: Product[]; onOpen: (id: string) => void; photo: string }) {
  const beam = useSharedValue(0);
  useEffect(() => {
    beam.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        withDelay(300, withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) })),
      ),
      -1,
    );
  }, [beam]);
  const beamStyle = useAnimatedStyle(() => ({ transform: [{ translateY: 8 + beam.value * 104 }] }));

  if (!packs.length) return null;
  const [front, ...back] = packs;
  const W = 92;
  const H = 128;
  return (
    <View style={{ width: 124, height: 200, alignSelf: "center" }} accessibilityElementsHidden>
      {back.map((p, i) => (
        <View
          key={p.id}
          style={{
            position: "absolute",
            top: i ? 4 : 44,
            left: i ? 44 : -14,
            width: W - 20,
            height: H - 28,
            borderRadius: 12,
            backgroundColor: photo,
            alignItems: "center",
            justifyContent: "center",
            opacity: 0.92,
            transform: [{ rotate: i ? "12deg" : "-14deg" }],
          }}
        >
          <Image source={p.image} resizeMode="contain" style={{ width: W - 32, height: H - 44 }} />
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={front.name.en}
        onPress={() => onOpen(front.id)}
        style={{
          position: "absolute",
          top: 28,
          left: 16,
          width: W,
          height: H,
          borderRadius: 16,
          backgroundColor: "#FFFFFF",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        }}
      >
        <Image source={front.image} resizeMode="contain" style={{ width: W - 16, height: H - 16 }} />
        <Animated.View
          pointerEvents="none"
          style={[
            { position: "absolute", top: 0, left: 6, right: 6, height: 2, borderRadius: 1, backgroundColor: "#3DDC97", opacity: 0.9 },
            beamStyle,
          ]}
        />
      </Pressable>
      {front.score !== undefined ? (
        <View
          style={{
            position: "absolute",
            top: 140,
            left: 66,
            minWidth: 56,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 12,
            backgroundColor: "#FFFFFF",
            alignItems: "center",
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
          }}
        >
          <AppText display weight="bold" style={{ fontSize: 20, lineHeight: 24, color: "#176A4B", fontVariant: ["tabular-nums"] }}>
            {Math.round(front.score)}
          </AppText>
          <AppText style={{ fontSize: 10, color: "#718078" }}>/100</AppText>
        </View>
      ) : null}
    </View>
  );
}

function PulseDot() {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1);
  }, [v]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - v.value), transform: [{ scale: 1 + v.value * 1.6 }] }));
  return (
    <View style={{ width: 8, height: 8, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[{ position: "absolute", width: 8, height: 8, borderRadius: 4, backgroundColor: "#3DDC97" }, ring]} />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#3DDC97" }} />
    </View>
  );
}

function ScoreChip({ score }: { score: number }) {
  const palette = usePalette();
  return (
    <View style={{ minWidth: 40, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: scoreSoft(palette, score), alignItems: "center" }}>
      <AppText weight="semibold" style={{ fontSize: 14, color: scoreColor(palette, score), fontVariant: ["tabular-nums"] }}>
        {Math.round(score)}
      </AppText>
    </View>
  );
}

function AisleCard({ product, en, onPress }: { product: Product; en: boolean; onPress: () => void }) {
  const palette = usePalette();
  const language = en ? "en" : "bn";
  const group = product.catalog?.group ?? "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${productName(product, language)}, ${product.score}`}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 148,
        marginLeft: 4,
        borderRadius: 16,
        backgroundColor: palette.card,
        borderWidth: 1,
        borderColor: palette.line,
        overflow: "hidden",
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View style={{ height: 120, backgroundColor: palette.photo, alignItems: "center", justifyContent: "center" }}>
        <Image source={product.image} resizeMode="contain" style={{ width: 96, height: 96 }} />
        <View style={{ position: "absolute", top: 8, right: 8 }}>
          <ScoreChip score={product.score ?? 0} />
        </View>
      </View>
      <View style={{ padding: 12, gap: 4 }}>
        <AppText numberOfLines={1} style={{ fontSize: 11, color: palette.muted }}>
          {AISLE_LABEL[group]?.[language] ?? group}
        </AppText>
        <AppText weight="semibold" numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, minHeight: 36 }}>
          {productName(product, language)}
        </AppText>
      </View>
    </Pressable>
  );
}

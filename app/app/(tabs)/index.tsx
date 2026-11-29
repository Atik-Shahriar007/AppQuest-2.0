import { useMemo } from "react";
import { AISLE_LABEL } from "@/lib/nutrition-utils";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  AppText,
  PageHeader,
  PrimaryButton,
  Screen,
  SectionHeading,
  SecondaryButton,
  usePalette,
} from "@/components/nutriscan-ui";
import {
  filterProductsByChildSafe,
  filterProductsByHalal,
  productById,
  productName,
  products,
  t,
  useCatalogVersion,
} from "@/lib/nutriscan-data";
import type { Category } from "@/lib/nutriscan-data";
import { dailyTips } from "@/lib/nutrifacts";
import { useNutriScan } from "@/lib/nutriscan-state";


export default function HomeScreen() {
  const router = useRouter();
  const { language, halalMode, childSafeMode, history } =
    useNutriScan();
  const palette = usePalette();

  const catalogVersion = useCatalogVersion();
  const visibleProducts = useMemo(
    () =>
      filterProductsByChildSafe(
        filterProductsByHalal(products, halalMode),
        childSafeMode,
      ).filter((p) => p.community !== "pending"),
    // catalogVersion: community products arrive after the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [halalMode, childSafeMode, catalogVersion],
  );
  const recentProducts = useMemo(
    () =>
      history
        .slice(0, 5)
        .map((entry) => productById(entry.productId))
        .filter((p): p is NonNullable<typeof p> => p !== undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, catalogVersion],
  );

  const tip = dailyTips[0];

  const openProduct = (productId: string) => {
    router.push({ pathname: "/product/[id]", params: { id: productId } });
  };
  const categories: Category[] = ["food", "personalCare", "household"];

  const bestPerAisle = useMemo(() => {
    const best = new Map<string, (typeof visibleProducts)[number]>();
    for (const p of visibleProducts) {
      const g = p.catalog?.group;
      if (p.category !== "food" || p.score === undefined || !g) continue;
      const cur = best.get(g);
      if (!cur || (cur.score ?? 0) < p.score) best.set(g, p);
    }
    return [...best.values()].sort((x, y) => (y.score ?? 0) - (x.score ?? 0));
  }, [visibleProducts]);

  const scoreColor = (score: number) =>
    score >= 60 ? palette.green : score >= 40 ? palette.amberInk : palette.clay;

  return (
    <Screen contentStyle={{ gap: 24 }}>
      <PageHeader title="" />

      <View style={{ gap: 12 }}>
        <AppText display weight="semibold" style={{ fontSize: 24, lineHeight: 30 }}>
          {language === "en" ? "Check a pack before you buy it" : "কেনার আগে প্যাকেট যাচাই করুন"}
        </AppText>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={language === "en" ? "Search products" : "পণ্য খুঁজুন"}
            onPress={() => router.push("/(tabs)/discover")}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 48,
              borderRadius: 8,
              backgroundColor: palette.card,
              borderWidth: 1,
              borderColor: palette.line,
              paddingHorizontal: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <MaterialCommunityIcons name="magnify" size={18} color={palette.muted} />
            <AppText style={{ color: palette.muted, fontSize: 14 }}>
              {language === "en" ? "Search 67 products" : "৬৭টি পণ্য খুঁজুন"}
            </AppText>
          </Pressable>
          <PrimaryButton
            title={language === "en" ? "Scan" : "স্ক্যান"}
            icon="barcode-scan"
            onPress={() => router.push("/scan")}
            style={{ paddingHorizontal: 16 }}
          />
        </View>
      </View>

      <View style={{ gap: 4 }}>
        <SectionHeading
          title={language === "en" ? "Highest score in each aisle" : "প্রতিটি তাকে সর্বোচ্চ স্কোর"}
          action={t(language, "seeAll")}
          onAction={() => router.push("/(tabs)/discover")}
        />
        {bestPerAisle.length ? (
          bestPerAisle.map((product, index) => (
            <Pressable
              key={product.id}
              accessibilityRole="button"
              accessibilityLabel={`${productName(product, language)}, ${product.score}`}
              onPress={() => openProduct(product.id)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 8,
                borderTopWidth: index ? 1 : 0,
                borderTopColor: palette.line,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <View style={{ width: 44, height: 44, borderRadius: 6, backgroundColor: palette.photo, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                <Image source={product.image} resizeMode="contain" style={{ width: 40, height: 40 }} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <AppText style={{ fontSize: 12, color: palette.muted }}>
                  {AISLE_LABEL[product.catalog?.group ?? ""]?.[language] ?? product.catalog?.group}
                </AppText>
                <AppText weight="semibold" numberOfLines={1} style={{ fontSize: 14 }}>
                  {productName(product, language)}
                </AppText>
              </View>
              <AppText weight="semibold" style={{ fontSize: 18, minWidth: 44, textAlign: "right", color: scoreColor(product.score ?? 0), fontVariant: ["tabular-nums"] }}>
                {Math.round(product.score ?? 0)}
              </AppText>
            </Pressable>
          ))
        ) : (
          <View style={{ paddingVertical: 12, gap: 8 }}>
            <AppText style={{ fontSize: 14 }}>{t(language, "halalEmptyBody")}</AppText>
            <SecondaryButton title={t(language, "turnOffHalalMode")} onPress={() => router.push("/(tabs)/profile")} />
          </View>
        )}
      </View>

      {recentProducts.length ? (
        <View style={{ gap: 8 }}>
          <SectionHeading
            title={t(language, "recentScans")}
            action={t(language, "seeAll")}
            onAction={() => router.push("/(tabs)/history")}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {recentProducts.map((product) => (
              <Pressable
                key={product.id}
                accessibilityRole="button"
                accessibilityLabel={productName(product, language)}
                onPress={() => openProduct(product.id)}
                style={({ pressed }) => ({ width: 96, gap: 6, opacity: pressed ? 0.86 : 1 })}
              >
                <View style={{ width: 96, height: 96, borderRadius: 8, backgroundColor: palette.card, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                  <Image source={product.image} resizeMode="contain" style={{ width: 84, height: 84 }} />
                </View>
                <AppText numberOfLines={2} style={{ fontSize: 12, lineHeight: 16 }}>
                  {productName(product, language)}
                </AppText>
                {product.category === "food" && product.score !== undefined ? (
                  <AppText weight="semibold" style={{ fontSize: 13, color: scoreColor(product.score), fontVariant: ["tabular-nums"] }}>
                    {product.score}
                  </AppText>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={{ gap: 4 }}>
        <SectionHeading title={t(language, "categories")} />
        {categories.map((category, index) => {
          const count = visibleProducts.filter((product) => product.category === category).length;
          const label =
            category === "food" ? t(language, "food") : category === "personalCare" ? t(language, "personalCare") : t(language, "household");
          return (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => router.push({ pathname: "/(tabs)/discover", params: { category } })}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                minHeight: 44,
                borderTopWidth: index ? 1 : 0,
                borderTopColor: palette.line,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <AppText style={{ flex: 1, fontSize: 15 }}>{label}</AppText>
              <AppText style={{ fontSize: 13, color: palette.muted, fontVariant: ["tabular-nums"], marginRight: 4 }}>{count}</AppText>
              <MaterialCommunityIcons name="chevron-right" size={18} color={palette.muted} />
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 6 }}>
        <SectionHeading title={language === "en" ? "Tip" : "টিপস"} action={t(language, "seeAll")} onAction={() => router.push("/account/tips" as never)} />
        <AppText weight="semibold" style={{ fontSize: 15 }}>
          {tip.title[language]}
        </AppText>
        <AppText style={{ fontSize: 14, lineHeight: 21 }}>{tip.body[language]}</AppText>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(tip.sourceUrl)}
          style={({ pressed }) => ({ minHeight: 32, justifyContent: "center", alignSelf: "flex-start", opacity: pressed ? 0.72 : 1 })}
        >
          <AppText weight="medium" style={{ color: palette.green, fontSize: 13 }}>
            {tip.sourceTitle}
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

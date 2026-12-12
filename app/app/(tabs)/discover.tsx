import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import {
  AppText,
  Card,
  EmptyState,
  Field,
  GradientPanel,
  PageHeader,
  Screen,
  ScoreChip,
  SecondaryButton,
  SectionHeading,
  useElevation,
  useGradients,
  usePalette,
} from "@/components/nutriscan-ui";
import { RADIUS } from "@/lib/design/tokens";
import {
  categoryLabel,
  filterProductsByChildSafe,
  filterProductsByHalal,
  products,
  productBrand,
  productName,
  t,
  useCatalogVersion,
} from "@/lib/nutriscan-data";
import type { Category } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";

const filters: (Category | "all")[] = ["food", "all", "personalCare", "household"];
const filterKey = (category: Category | "all") =>
  category === "all" ? "allProducts" : category;
const categoryFromParam = (value?: string): Category | "all" =>
  value === "all" || value === "personalCare" || value === "household" || value === "food"
    ? value
    : "food";

export default function DiscoverScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const { language, halalMode, childSafeMode, setChildSafeMode } = useNutriScan();
  const palette = usePalette();
  const gradients = useGradients();
  const shadow = useElevation();
  const en = language === "en";

  const [category, setCategory] = useState<Category | "all">(() =>
    categoryFromParam(params.category),
  );
  const [query, setQuery] = useState("");

  useEffect(() => {
    // Route params can change while the tab remains mounted; sync the selected filter.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (params.category) setCategory(categoryFromParam(params.category));
  }, [params.category]);

  const catalogVersion = useCatalogVersion();
  const visibleProducts = useMemo(
    () =>
      filterProductsByChildSafe(filterProductsByHalal(products, halalMode), childSafeMode).filter(
        (product) => {
          const words =
            `${product.name.en} ${product.name.bn} ${product.brand.en} ${product.brand.bn} ${product.size.en}`.toLocaleLowerCase();
          return (
            (category === "all" || product.category === category) &&
            (!query.trim() || words.includes(query.trim().toLocaleLowerCase()))
          );
        },
      ),
    // catalogVersion: community products arrive after the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [category, childSafeMode, halalMode, query, catalogVersion],
  );

  const title =
    category === "food"
      ? t(language, "foodShelf")
      : category === "all"
        ? t(language, "allCategories")
        : categoryLabel(category, language);

  return (
    <Screen contentStyle={{ gap: 18 }}>
      <PageHeader title={t(language, "discoverTitle")} subtitle={t(language, "discoverSubtitle")} />

      {childSafeMode ? (
        <Card
          variant="flat"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: palette.amberSoft,
            paddingVertical: 11,
          }}
        >
          <MaterialCommunityIcons name="baby-face-outline" size={19} color={palette.amberInk} />
          <AppText
            weight="semibold"
            style={{ flex: 1, color: palette.amberInk, fontSize: 12, lineHeight: 17 }}
          >
            {en
              ? "Child Safe Mode is on — products marked not suitable for children are hidden."
              : "শিশু-নিরাপদ মোড চালু — শিশুদের জন্য অনুপযুক্ত পণ্য লুকানো আছে।"}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={en ? "Turn off Child Safe Mode" : "শিশু-নিরাপদ মোড বন্ধ করুন"}
            onPress={() => setChildSafeMode(false)}
            hitSlop={8}
            style={({ pressed }) => ({
              paddingHorizontal: 8,
              paddingVertical: 6,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <AppText weight="semibold" style={{ color: palette.amberInk, fontSize: 12 }}>
              {en ? "Turn off" : "বন্ধ করুন"}
            </AppText>
          </Pressable>
        </Card>
      ) : null}

      <Field
        value={query}
        onChangeText={setQuery}
        placeholder={t(language, "searchCatalog")}
        accessibilityLabel={t(language, "searchCatalog")}
        accessibilityHint={en ? "Search product and brand names" : "পণ্য ও ব্র্যান্ডের নাম খুঁজুন"}
        returnKeyType="search"
        icon="magnify"
        right={
          query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={en ? "Clear search" : "অনুসন্ধান মুছুন"}
              onPress={() => setQuery("")}
              hitSlop={10}
              style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
            >
              <MaterialCommunityIcons name="close-circle" size={18} color={palette.muted} />
            </Pressable>
          ) : null
        }
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingRight: 6, paddingVertical: 4 }}
        style={{ marginHorizontal: -2 }}
      >
        {filters.map((item) => {
          const active = category === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="tab"
              accessibilityLabel={t(language, filterKey(item))}
              accessibilityState={{ selected: active }}
              onPress={() => setCategory(item)}
              hitSlop={4}
              style={({ pressed }) => ({
                minHeight: 42,
                borderRadius: RADIUS.pill,
                borderWidth: 1,
                borderColor: active ? palette.green : palette.line,
                backgroundColor: active ? palette.green : palette.card,
                paddingHorizontal: 16,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                ...(active ? shadow.green : shadow.subtle),
                opacity: pressed ? 0.86 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              {active ? <MaterialCommunityIcons name="check" size={13} color={palette.onGreen} /> : null}
              <AppText
                weight="semibold"
                style={{ color: active ? palette.onGreen : palette.ink, fontSize: 13 }}
              >
                {t(language, filterKey(item))}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <SectionHeading title={title} />
        </View>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: RADIUS.pill,
            backgroundColor: palette.surfaceAlt,
            borderWidth: 1,
            borderColor: palette.line,
          }}
        >
          <AppText
            weight="semibold"
            style={{ color: palette.ink, fontSize: 11.5, fontVariant: ["tabular-nums"] }}
          >
            {visibleProducts.length}
          </AppText>
        </View>
      </View>

      {visibleProducts.length ? (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
            rowGap: 12,
          }}
        >
          {visibleProducts.map((product) => (
            <Pressable
              key={product.id}
              accessibilityRole="button"
              accessibilityLabel={`${productName(product, language)}, ${productBrand(product, language)}, ${en ? "View details" : "বিস্তারিত দেখুন"}`}
              accessibilityHint={en ? "Opens the product preview" : "পণ্যের প্রিভিউ খুলুন"}
              onPress={() =>
                router.push({ pathname: "/product/[id]", params: { id: product.id } })
              }
              style={({ pressed }) => ({
                width: "48.4%",
                borderRadius: RADIUS.xl,
                overflow: "hidden",
                backgroundColor: palette.card,
                borderWidth: 1,
                borderColor: palette.line,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                ...shadow.card,
              })}
            >
              <View style={{ backgroundColor: palette.photo, overflow: "hidden" }}>
                <GradientPanel
                  colors={gradients.cardSheen}
                  style={{ position: "absolute", left: 0, right: 0, top: 0, height: 56 }}
                />
                <Image
                  source={product.image}
                  resizeMode="contain"
                  style={{ width: "100%", height: 128 }}
                />
                {product.score !== undefined ? (
                  <View style={{ position: "absolute", top: 9, right: 9 }}>
                    <ScoreChip score={product.score} size="sm" />
                  </View>
                ) : null}
              </View>
              <View style={{ padding: 12, gap: 3 }}>
                <AppText
                  numberOfLines={1}
                  style={{
                    color: palette.muted,
                    fontSize: 10,
                    lineHeight: 13,
                    letterSpacing: 0.5,
                  }}
                >
                  {productBrand(product, language).toUpperCase()}
                </AppText>
                <AppText
                  weight="semibold"
                  numberOfLines={2}
                  style={{ minHeight: 36, fontSize: 13, lineHeight: 18 }}
                >
                  {productName(product, language)}
                </AppText>
                <AppText style={{ color: palette.muted, fontSize: 11.5 }}>
                  {product.size[language]}
                </AppText>
                {product.score === undefined ? (
                  <AppText style={{ color: palette.muted, fontSize: 11.5, marginTop: 4 }}>
                    {t(language, "noGrade")}
                  </AppText>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : (
        <Card style={{ paddingVertical: 6 }}>
          <EmptyState
            icon={halalMode ? "shield-off-outline" : "magnify-close"}
            title={
              halalMode
                ? t(language, "halalEmptyTitle")
                : en
                  ? "No matching products"
                  : "মিল থাকা পণ্য নেই"
            }
            body={
              halalMode
                ? t(language, "halalEmptyBody")
                : en
                  ? "Try another product or brand name."
                  : "অন্য পণ্য বা ব্র্যান্ডের নাম দিয়ে দেখুন।"
            }
            action={
              halalMode
                ? {
                    label: t(language, "turnOffHalalMode"),
                    onPress: () => router.push("/(tabs)/more"),
                  }
                : query.trim()
                  ? {
                      label: en ? "Clear search" : "অনুসন্ধান মুছুন",
                      onPress: () => setQuery(""),
                    }
                  : undefined
            }
          />
        </Card>
      )}

      {halalMode && visibleProducts.length ? (
        <SecondaryButton
          title={t(language, "turnOffHalalMode")}
          icon="shield-off-outline"
          onPress={() => router.push("/(tabs)/more")}
        />
      ) : null}

      <AppText style={{ fontSize: 11.5, lineHeight: 17, color: palette.muted }}>
        {t(language, "demoProductCaveat")}
      </AppText>
    </Screen>
  );
}

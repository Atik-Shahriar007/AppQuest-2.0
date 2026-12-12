import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { View } from "react-native";

import {
  AppText,
  Card,
  EmptyState,
  GradientPanel,
  ListRow,
  PageHeader,
  PrimaryButton,
  ProductRow,
  Screen,
  SectionHeading,
  SecondaryButton,
  ToggleCard,
  useGradients,
  usePalette,
} from "@/components/nutriscan-ui";
import { RADIUS } from "@/lib/design/tokens";
import { filterProductsByHalal, productById, products, t } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";

export default function MoreScreen() {
  const router = useRouter();
  const palette = usePalette();
  const gradients = useGradients();
  const { language, favorites, halalMode, setHalalMode } = useNutriScan();
  const en = language === "en";

  const favoriteProducts = filterProductsByHalal(
    favorites.map((id) => productById(id)).filter((item) => item !== undefined),
    halalMode,
  );
  const openProduct = (id: string) => router.push({ pathname: "/product/[id]", params: { id } });

  return (
    <Screen contentStyle={{ gap: 20 }}>
      <PageHeader title={t(language, "moreTitle")} subtitle={t(language, "moreSubtitle")} />

      <GradientPanel colors={gradients.hero} radius={RADIUS.xxl} style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 16,
              backgroundColor: palette.heroBorder,
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.2)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons name="leaf-circle-outline" size={25} color={palette.heroInk} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <AppText weight="semibold" style={{ fontSize: 15.5, color: palette.heroInk }}>
              {t(language, "brandAbout")}
            </AppText>
            <AppText style={{ color: "rgba(248,251,249,0.74)", fontSize: 12, lineHeight: 17 }}>
              {t(language, "prototypeStatus")}
            </AppText>
          </View>
        </View>
      </GradientPanel>

      <ToggleCard
        icon="shield-check-outline"
        title={t(language, "halalMode")}
        subtitle={halalMode ? t(language, "halalModeActive") : t(language, "halalModeDescription")}
        value={halalMode}
        onValueChange={setHalalMode}
      />

      <PrimaryButton
        title={en ? "Scan a product" : "পণ্য স্ক্যান করুন"}
        icon="barcode-scan"
        onPress={() => router.push("/scan")}
      />

      <Card style={{ paddingVertical: 2, paddingHorizontal: 14, gap: 0 }}>
        <ListRow
          first
          icon="account-edit-outline"
          title={t(language, "openProfile")}
          subtitle={t(language, "profileSubtitle")}
          onPress={() => router.push("/(tabs)/profile")}
        />
        <ListRow
          icon="lightbulb-on-outline"
          tone="amber"
          title={t(language, "openNutriFacts")}
          subtitle={t(language, "nutriFactsSubtitle")}
          onPress={() => router.push("/(tabs)/nutrifacts")}
        />
        <ListRow
          icon="podium-gold"
          tone="accent"
          title={t(language, "openCommunity")}
          subtitle={t(language, "leaderboardBody")}
          onPress={() => router.push("/(tabs)/community")}
        />
        <ListRow
          icon="heart-outline"
          tone="clay"
          title={t(language, "openSupport")}
          subtitle={t(language, "supportBody")}
          onPress={() => router.push("/(tabs)/support")}
        />
      </Card>

      <View style={{ gap: 10 }}>
        <SectionHeading title={t(language, "favoritesTitle")} />
        <Card style={{ paddingHorizontal: 14, paddingVertical: 2, gap: 0 }}>
          {favoriteProducts.length ? (
            favoriteProducts.map((product, index) => (
              <View key={product.id}>
                {index ? (
                  <View style={{ height: 1, backgroundColor: palette.line }} />
                ) : null}
                <ProductRow
                  product={product}
                  onPress={() => openProduct(product.id)}
                  aside={<MaterialCommunityIcons name="star" size={18} color={palette.amber} />}
                />
              </View>
            ))
          ) : (
            <EmptyState
              icon={halalMode && favorites.length ? "shield-off-outline" : "star-outline"}
              title={halalMode && favorites.length ? t(language, "halalEmptyTitle") : t(language, "noFavorites")}
              body={
                halalMode && favorites.length
                  ? t(language, "halalEmptyBody")
                  : t(language, "emptyFavoritesHint")
              }
              action={
                halalMode && favorites.length
                  ? {
                      label: t(language, "turnOffHalalMode"),
                      onPress: () => setHalalMode(false),
                    }
                  : undefined
              }
            />
          )}
        </Card>
      </View>

      {halalMode && favorites.length ? (
        <SecondaryButton
          title={t(language, "turnOffHalalMode")}
          icon="shield-off-outline"
          onPress={() => setHalalMode(false)}
        />
      ) : null}

      <AppText style={{ color: palette.muted, textAlign: "center", fontSize: 11.5 }}>
        {filterProductsByHalal(products, halalMode).length} {t(language, "resultCount")}
      </AppText>
    </Screen>
  );
}

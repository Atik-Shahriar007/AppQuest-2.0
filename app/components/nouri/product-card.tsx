import React from "react";
import { Image, Pressable, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText, usePalette } from "@/components/nutriscan-ui";
import type { Language, Product } from "@/lib/nutriscan-data";
import { productBrand, productName } from "@/lib/nutriscan-data";

const BAND: Record<string, { en: string; bn: string }> = {
  excellent: { en: "Excellent", bn: "চমৎকার" },
  good: { en: "Good", bn: "ভালো" },
  moderate: { en: "Moderate", bn: "মাঝারি" },
  low: { en: "Low", bn: "কম" },
};

/** A catalog product Nouri talked about: photo, name, score. Tapping opens the product page. */
export function NouriProductCard({
  product,
  language,
  onPress,
}: {
  product: Product;
  language: Language;
  onPress: () => void;
}) {
  const palette = usePalette();
  const nqss = product.catalog?.nqss;
  const score = nqss?.score ?? null;
  const tone = score === null ? palette.muted : score >= 60 ? palette.green : score >= 40 ? palette.amberInk : palette.clay;
  const iq = nqss?.ingredientQuality;
  const concerns = (iq?.findings ?? []).filter((f) => f.points >= 1).length;
  const meta =
    product.category !== "food"
      ? language === "en"
        ? "Personal or home care"
        : "ব্যক্তিগত বা ঘরোয়া পরিচর্যা"
      : iq
        ? language === "en"
          ? concerns > 0
            ? `${concerns} additive${concerns > 1 ? "s" : ""} of note`
            : "No additives of note"
          : concerns > 0
            ? `${concerns}টি উল্লেখযোগ্য অ্যাডিটিভ`
            : "উল্লেখযোগ্য অ্যাডিটিভ নেই"
        : productBrand(product, language);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${productName(product, language)}${score !== null ? `, score ${score}` : ""}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 8,
        paddingRight: 12,
        borderRadius: 10,
        backgroundColor: palette.card,
        borderWidth: 1,
        borderColor: palette.line,
        opacity: pressed ? 0.86 : 1,
      })}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 6,
          backgroundColor: palette.photo,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <Image source={product.image} resizeMode="contain" style={{ width: 46, height: 46 }} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText weight="semibold" numberOfLines={1} style={{ fontSize: 14, lineHeight: 19 }}>
          {productName(product, language)}
        </AppText>
        <AppText numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, color: palette.muted }}>
          {productBrand(product, language)} · {meta}
        </AppText>
      </View>
      {score !== null ? (
        <View style={{ alignItems: "flex-end", minWidth: 52 }}>
          <AppText display weight="semibold" style={{ fontSize: 20, lineHeight: 24, color: tone, fontVariant: ["tabular-nums"] }}>
            {Math.round(score)}
          </AppText>
          <AppText style={{ fontSize: 11, lineHeight: 14, color: palette.muted }}>
            {nqss?.band ? BAND[nqss.band][language] : ""}
          </AppText>
        </View>
      ) : (
        <MaterialCommunityIcons name="chevron-right" size={18} color={palette.muted} />
      )}
    </Pressable>
  );
}

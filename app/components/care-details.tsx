/**
 * Personal and home care details straight from the product record: what it is, how to use it,
 * warnings and the team's assessment. Care products have no score, so this is their substance.
 * Record text is English; only the headings are translated.
 */
import { useState } from "react";
import { Pressable, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText, SectionHeading, usePalette } from "@/components/nutriscan-ui";
import type { CatalogProduct } from "@/shared/catalog/types";
import type { Language } from "@/lib/nutriscan-data";

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" && v ? [v] : [];

const cite = (s: string) => s.replace(/\s*\[reference:\d+\]/g, "");

type Block = { key: string; en: string; bn: string; items: string[] };

export function CareDetailsSection({ product, language }: { product: CatalogProduct; language: Language }) {
  const palette = usePalette();
  const [open, setOpen] = useState<string[]>(["about"]);
  const care = product.care;
  if (!care) return null;
  const en = language === "en";
  const info = (care.productInformation ?? {}) as Record<string, unknown>;
  const safety = (care.safetyInformation ?? {}) as Record<string, unknown>;
  const assess = (care.assessment ?? {}) as Record<string, unknown>;
  const firstAid = Object.entries((safety.first_aid_information ?? {}) as Record<string, unknown>)
    .filter(([, v]) => typeof v === "string")
    .map(([k, v]) => `${k.charAt(0).toUpperCase()}${k.slice(1)}: ${v}`);

  const facts: [string, string | null | undefined][] = [
    [en ? "Type" : "ধরন", (info.product_type as string) ?? care.type],
    [en ? "Variant" : "ভ্যারিয়েন্ট", care.variant],
    [en ? "Size" : "পরিমাণ", product.netQuantity],
    [en ? "Pack" : "প্যাকেট", care.packType],
    [en ? "Fragrance" : "সুগন্ধ", info.fragrance as string],
    [en ? "Made by" : "প্রস্তুতকারক", care.manufacturer],
    [en ? "Made in" : "উৎপাদনের দেশ", care.countryOfOrigin],
  ];

  const blocks: Block[] = [
    {
      key: "about",
      en: "What it does",
      bn: "কী কাজ করে",
      items: [...strings(care.description), ...strings(info.intended_use)],
    },
    { key: "features", en: "Key features", bn: "প্রধান বৈশিষ্ট্য", items: strings(info.key_features) },
    { key: "for", en: "Suitable for", bn: "যাদের জন্য", items: [...strings(info.suitable_for), ...strings(info.suitable_surfaces)] },
    {
      key: "use",
      en: "How to use",
      bn: "ব্যবহারবিধি",
      items: [...strings(safety.usage_instructions), ...strings(safety.dilution_instructions)],
    },
    {
      key: "safety",
      en: "Warnings",
      bn: "সতর্কতা",
      items: [
        ...new Set(
          [
            "usage_warnings",
            "key_concerns",
            "potential_irritants",
            "irritants",
            "hazard_classification",
            "precautions",
            "skin_contact_warning",
            "eye_contact_warning",
            "ingestion_warning",
            "ventilation_requirements",
          ].flatMap((k) => strings(safety[k])),
        ),
      ],
    },
    { key: "aid", en: "First aid", bn: "প্রাথমিক চিকিৎসা", items: firstAid },
    { key: "store", en: "Storage", bn: "সংরক্ষণ", items: strings(safety.storage_instructions) },
    { key: "good", en: "Good points", bn: "ভালো দিক", items: strings(assess.positive_aspects) },
    { key: "watch", en: "Things to watch", bn: "খেয়াল রাখুন", items: strings(assess.potential_concerns) },
    { key: "advice", en: "Advice", bn: "পরামর্শ", items: strings(assess.recommendations) },
  ].filter((b) => b.items.length);

  return (
    <View style={{ gap: 8 }}>
      <SectionHeading title={en ? "About this product" : "পণ্যটি সম্পর্কে"} />
      <View style={{ borderRadius: 14, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line, paddingHorizontal: 16 }}>
        <View style={{ paddingVertical: 12, gap: 8 }}>
          {facts
            .filter(([, v]) => v)
            .map(([label, v]) => (
              <View key={label} style={{ flexDirection: "row", gap: 12 }}>
                <AppText style={{ width: 88, fontSize: 13, lineHeight: 19, color: palette.muted }}>{label}</AppText>
                <AppText style={{ flex: 1, fontSize: 13, lineHeight: 19 }}>{v}</AppText>
              </View>
            ))}
        </View>
        {blocks.map((b) => {
          const expanded = open.includes(b.key);
          return (
            <View key={b.key} style={{ borderTopWidth: 1, borderTopColor: palette.line }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setOpen((o) => (expanded ? o.filter((k) => k !== b.key) : [...o, b.key]))}
                style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, opacity: pressed ? 0.76 : 1 })}
              >
                <AppText weight="semibold" style={{ flex: 1, fontSize: 14 }}>
                  {en ? b.en : b.bn}
                </AppText>
                <MaterialCommunityIcons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={palette.muted} />
              </Pressable>
              {expanded ? (
                <View style={{ paddingBottom: 12, gap: 8 }}>
                  {b.items.map((item, i) => (
                    <AppText key={i} style={{ fontSize: 13, lineHeight: 19 }}>
                      {b.items.length > 1 ? "• " : ""}
                      {cite(item)}
                    </AppText>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

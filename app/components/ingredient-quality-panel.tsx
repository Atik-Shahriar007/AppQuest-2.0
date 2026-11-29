import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText, SectionHeading, usePalette } from "@/components/nutriscan-ui";
import type { Language } from "@/lib/nutriscan-data";
import type { NqssResult } from "@/shared/nqss/engine";

const CEILING_TEXT: Record<string, { en: string; bn: string }> = {
  "worst_band:freeSugar": { en: "very high free sugar", bn: "খুব বেশি ফ্রি সুগার" },
  "worst_band:sodium": { en: "very high sodium", bn: "খুব বেশি সোডিয়াম" },
  "worst_band:saturatedFat": { en: "very high saturated fat", bn: "খুব বেশি স্যাচুরেটেড ফ্যাট" },
  non_sugar_sweetened_beverage: { en: "non-sugar sweeteners in a drink", bn: "পানীয়তে কৃত্রিম মিষ্টিকারক" },
};

/** NQSS v1.1 section 4.9: what the ingredient list did to the score, additive by additive. */
export function IngredientQualityPanel({ nqss, language }: { nqss: NqssResult; language: Language }) {
  const palette = usePalette();
  const [showAll, setShowAll] = useState(false);
  const iq = nqss.ingredientQuality;
  if (!iq) return null;
  const en = language === "en";
  const costed = iq.findings.filter((f) => f.points > 0);
  const free = iq.findings.filter((f) => f.points === 0);
  const shown = showAll ? costed : costed.slice(0, 5);
  const tone = iq.points >= 8 ? palette.green : iq.points >= 5 ? palette.amberInk : palette.clay;
  const lost = nqss.nutrientScore != null && nqss.score != null ? Math.max(0, nqss.nutrientScore - nqss.score) : 0;
  const ceilingApplied = nqss.flags.includes("ceiling_applied");

  return (
    <View style={{ gap: 12 }}>
      <SectionHeading title={en ? "Ingredient quality" : "উপাদানের মান"} />
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
        <AppText display weight="semibold" style={{ fontSize: 28, lineHeight: 32, color: tone, fontVariant: ["tabular-nums"] }}>
          {iq.points}
          <AppText style={{ fontSize: 15, color: palette.muted }}>/10</AppText>
        </AppText>
        <AppText style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
          {costed.length === 0
            ? en
              ? "Recognisable ingredients, no additives of concern."
              : "চেনা উপাদান, উদ্বেগজনক কোনো অ্যাডিটিভ নেই।"
            : en
              ? `${costed.length} additive${costed.length > 1 ? "s" : ""} lowered the score${lost >= 0.1 && !ceilingApplied ? ` by ${lost.toFixed(1)} points` : ""}.`
              : `${costed.length}টি অ্যাডিটিভ স্কোর কমিয়েছে${lost >= 0.1 && !ceilingApplied ? ` (${lost.toFixed(1)} পয়েন্ট)` : ""}।`}
        </AppText>
      </View>

      {shown.length ? (
        <View>
          {shown.map((f, i) => (
            <View
              key={`${f.name}-${i}`}
              style={{ flexDirection: "row", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: palette.line }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <AppText weight="semibold" style={{ fontSize: 14 }}>
                  {f.name}
                  {f.code && !f.name.startsWith("E") ? <AppText style={{ fontSize: 13, color: palette.muted }}>{`  ${f.code}`}</AppText> : null}
                </AppText>
                <AppText style={{ fontSize: 13, lineHeight: 19, color: palette.muted }}>{f.reason}</AppText>
              </View>
              <AppText
                weight="semibold"
                style={{ fontSize: 14, minWidth: 36, textAlign: "right", color: f.points >= 2 ? palette.clay : palette.ink, fontVariant: ["tabular-nums"] }}
              >
                -{f.points}
              </AppText>
            </View>
          ))}
          {iq.complexityDeduction > 0 ? (
            <View style={{ flexDirection: "row", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: palette.line }}>
              <AppText style={{ flex: 1, fontSize: 13, lineHeight: 19 }}>
                {en ? `Many additives (${iq.concernCount})` : `অনেক অ্যাডিটিভ (${iq.concernCount})`}
              </AppText>
              <AppText weight="semibold" style={{ fontSize: 14, minWidth: 36, textAlign: "right", fontVariant: ["tabular-nums"] }}>
                -{iq.complexityDeduction}
              </AppText>
            </View>
          ) : null}
          {costed.length > 5 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowAll((v) => !v)}
              style={({ pressed }) => ({ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 4, borderTopWidth: 1, borderTopColor: palette.line, opacity: pressed ? 0.7 : 1 })}
            >
              <AppText weight="semibold" style={{ fontSize: 13, color: palette.green }}>
                {showAll ? (en ? "Show fewer" : "কম দেখান") : en ? `Show all ${costed.length}` : `সব ${costed.length}টি দেখুন`}
              </AppText>
              <MaterialCommunityIcons name={showAll ? "chevron-up" : "chevron-down"} size={16} color={palette.green} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {free.length ? (
        <AppText style={{ fontSize: 13, lineHeight: 19, color: palette.muted }}>
          {en ? "Also listed, no concern: " : "আরও আছে, উদ্বেগ নেই: "}
          {free.map((f) => f.name).join(", ")}
        </AppText>
      ) : null}

      {ceilingApplied && nqss.ceiling ? (
        <AppText style={{ fontSize: 13, lineHeight: 19 }}>
          {en ? "Score capped at 59.9 because of " : "স্কোর ৫৯.৯-এ সীমিত, কারণ "}
          {nqss.ceiling.reasons.map((r) => CEILING_TEXT[r]?.[language] ?? r).join(en ? " and " : " ও ")}
          {en ? ". Clean ingredients cannot make up for it." : "। ভালো উপাদান এটি পূরণ করতে পারে না।"}
        </AppText>
      ) : null}
    </View>
  );
}

import React, { useMemo } from "react";
import { View } from "react-native";
import { AppText, usePalette } from "@/components/nutriscan-ui";
import { parseMarkdown, type Inline } from "@/lib/markdown";

type Props = {
  text: string;
  /** Lower-cased product name -> id; bold text that names a product becomes a link. */
  productLinks?: Map<string, string>;
  onProductPress?: (id: string) => void;
};

const BODY = { fontSize: 15, lineHeight: 23 };

export function MarkdownView({ text, productLinks, onProductPress }: Props) {
  const palette = usePalette();
  const blocks = useMemo(() => parseMarkdown(text), [text]);

  const runs = (inlines: Inline[], keyPrefix: string, baseColor = palette.ink) =>
    inlines.map((r, i) => {
      const linkId = r.bold ? productLinks?.get(r.text.trim().toLowerCase()) : undefined;
      if (linkId && onProductPress) {
        return (
          <AppText
            key={`${keyPrefix}-${i}`}
            weight="semibold"
            accessibilityRole="link"
            onPress={() => onProductPress(linkId)}
            style={{ color: palette.green, textDecorationLine: "underline", textDecorationColor: palette.line }}
          >
            {r.text}
          </AppText>
        );
      }
      return (
        <AppText
          key={`${keyPrefix}-${i}`}
          weight={r.bold ? "semibold" : "regular"}
          style={[
            { color: baseColor },
            r.italic ? { color: palette.muted } : null,
            r.code ? { fontFamily: "monospace", fontSize: 13, backgroundColor: palette.neutralSoft } : null,
          ]}
        >
          {r.text}
        </AppText>
      );
    });

  return (
    <View style={{ gap: 10 }}>
      {blocks.map((b, bi) => {
        const key = `b${bi}`;
        switch (b.type) {
          case "heading":
            return (
              <AppText
                key={key}
                weight="semibold"
                style={{ fontSize: b.level === 1 ? 18 : 16, lineHeight: 24, marginTop: bi === 0 ? 0 : 6 }}
              >
                {runs(b.inlines, key)}
              </AppText>
            );
          case "paragraph":
            return (
              <AppText key={key} style={BODY}>
                {runs(b.inlines, key)}
              </AppText>
            );
          case "bullets":
          case "numbers":
            return (
              <View key={key} style={{ gap: 6 }}>
                {b.items.map((item, ii) => (
                  <View key={`${key}-${ii}`} style={{ flexDirection: "row", gap: 10 }}>
                    <View style={{ width: 16, alignItems: "flex-end" }}>
                      {b.type === "bullets" ? (
                        <View style={{ width: 5, height: 5, borderRadius: 1, backgroundColor: palette.muted, marginTop: 9 }} />
                      ) : (
                        <AppText style={{ ...BODY, color: palette.muted, fontVariant: ["tabular-nums"] }}>
                          {b.start + ii}.
                        </AppText>
                      )}
                    </View>
                    <AppText style={[BODY, { flex: 1 }]}>{runs(item, `${key}-${ii}`)}</AppText>
                  </View>
                ))}
              </View>
            );
          case "takeaway":
            return (
              <View
                key={key}
                style={{
                  borderTopWidth: 3,
                  borderTopColor: palette.ink,
                  paddingTop: 8,
                  marginTop: 4,
                  gap: 2,
                }}
              >
                <AppText weight="semibold" style={{ fontSize: 12, color: palette.muted }}>
                  {b.label}
                </AppText>
                <AppText weight="medium" style={BODY}>
                  {runs(b.inlines, key)}
                </AppText>
              </View>
            );
        }
      })}
    </View>
  );
}

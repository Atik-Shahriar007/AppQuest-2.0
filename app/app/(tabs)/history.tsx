import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import {
  AppText,
  Card,
  DemoNotice,
  EmptyState,
  PageHeader,
  PrimaryButton,
  ProductRow,
  Screen,
  SecondaryButton,
  SectionHeading,
  usePalette,
} from "@/components/nutriscan-ui";
import { isHalalEligible, productById, t } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";
import { RADIUS } from "@/lib/design/tokens";

export default function HistoryScreen() {
  const router = useRouter();
  const { language, history, halalMode, clearHistory } = useNutriScan();
  const palette = usePalette();
  const [confirmClear, setConfirmClear] = useState(false);
  const en = language === "en";

  const entries = history
    .map((entry) => ({ entry, product: productById(entry.productId) }))
    .filter((item) => item.product && (!halalMode || isHalalEligible(item.product)));

  const groups = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const today: typeof entries = [];
    const earlier: typeof entries = [];
    for (const item of entries) {
      const time = new Date(item.entry.scannedAt).getTime();
      if (Number.isFinite(time) && time >= startOfToday.getTime()) today.push(item);
      else earlier.push(item);
    }
    return [
      { key: "today", label: en ? "Today" : "আজ", items: today },
      { key: "earlier", label: en ? "Earlier" : "আগে", items: earlier },
    ].filter((group) => group.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history, halalMode, language]);

  const dateLabel = (date: string) => {
    try {
      return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-BD", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(date));
    } catch {
      return date;
    }
  };

  return (
    <Screen contentStyle={{ gap: 18 }}>
      <PageHeader
        title={t(language, "history")}
        subtitle={en ? "Revisit products you scanned or opened." : "আগে স্ক্যান করা বা দেখা পণ্য আবার খুলুন।"}
      />

      <DemoNotice>
        {en
          ? "History is kept on this device and, when you are signed in, saved to your account so recall alerts can reach you."
          : "ইতিহাস এই ডিভাইসে থাকে এবং সাইন ইন করলে আপনার অ্যাকাউন্টে সংরক্ষিত হয়, যাতে প্রত্যাহারের সতর্কতা আপনার কাছে পৌঁছায়।"}
      </DemoNotice>

      {entries.length > 0 ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <SectionHeading title={en ? `${entries.length} items` : `${entries.length}টি পণ্য`} />
            </View>
            <SecondaryButton
              accessibilityLabel={t(language, "clearHistory")}
              title={t(language, "clearHistory")}
              icon="delete-outline"
              onPress={() => setConfirmClear(true)}
              style={{ minHeight: 42, paddingHorizontal: 14 }}
            />
          </View>

          {confirmClear ? (
            <Card style={{ gap: 10, backgroundColor: palette.claySoft }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
                <MaterialCommunityIcons name="alert-outline" size={19} color={palette.clayInk} />
                <AppText weight="semibold" style={{ flex: 1, fontSize: 14, color: palette.clayInk }}>
                  {en ? "Clear all scan history?" : "সব স্ক্যানের ইতিহাস মুছবেন?"}
                </AppText>
              </View>
              <AppText style={{ color: palette.clayInk, fontSize: 12.5, lineHeight: 18 }}>
                {en
                  ? "This removes the saved history from this device only."
                  : "এতে শুধু এই ডিভাইসে সংরক্ষিত ইতিহাস মুছে যাবে।"}
              </AppText>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <PrimaryButton
                  title={en ? "Clear history" : "ইতিহাস মুছুন"}
                  icon="delete-outline"
                  onPress={() => {
                    clearHistory();
                    setConfirmClear(false);
                  }}
                  style={{ flex: 1, backgroundColor: palette.clay }}
                />
                <SecondaryButton
                  title={en ? "Cancel" : "বাতিল"}
                  onPress={() => setConfirmClear(false)}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          ) : null}

          {groups.map((group) => (
            <View key={group.key} style={{ gap: 10 }}>
              <AppText
                weight="semibold"
                style={{
                  color: palette.muted,
                  fontSize: 11,
                  lineHeight: 14,
                  letterSpacing: 0.8,
                }}
              >
                {group.label.toUpperCase()}
              </AppText>
              <Card style={{ paddingHorizontal: 14, paddingVertical: 2, gap: 0 }}>
                {group.items.map(({ entry, product }, index) =>
                  product ? (
                    <View key={`${entry.productId}-${entry.scannedAt}`}>
                      {index ? (
                        <View style={{ height: 1, backgroundColor: palette.line }} />
                      ) : null}
                      <ProductRow
                        product={product}
                        onPress={() =>
                          router.push({ pathname: "/product/[id]", params: { id: product.id } })
                        }
                        aside={
                          <View style={{ alignItems: "flex-end", gap: 4 }}>
                            <MaterialCommunityIcons
                              name="chevron-right"
                              size={18}
                              color={palette.muted}
                            />
                            <AppText style={{ fontSize: 10.5, color: palette.muted }}>
                              {dateLabel(entry.scannedAt)}
                            </AppText>
                          </View>
                        }
                      />
                    </View>
                  ) : null,
                )}
              </Card>
            </View>
          ))}
        </>
      ) : halalMode && history.length > 0 ? (
        <Card style={{ paddingVertical: 6 }}>
          <EmptyState
            icon="shield-off-outline"
            title={t(language, "halalEmptyTitle")}
            body={t(language, "halalEmptyBody")}
            action={{
              label: t(language, "turnOffHalalMode"),
              onPress: () => router.push("/(tabs)/more"),
            }}
          />
        </Card>
      ) : (
        <Card style={{ paddingVertical: 6 }}>
          <EmptyState
            icon="history"
            title={t(language, "emptyHistory")}
            body={t(language, "emptyHistoryBody")}
            action={{
              label: en ? "Scan a product" : "পণ্য স্ক্যান করুন",
              onPress: () => router.push("/scan"),
            }}
          />
        </Card>
      )}

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          padding: 12,
          borderRadius: RADIUS.lg,
          backgroundColor: palette.surfaceAlt,
        }}
      >
        <MaterialCommunityIcons name="lock-outline" size={15} color={palette.muted} />
        <AppText style={{ flex: 1, color: palette.muted, fontSize: 11.5, lineHeight: 16 }}>
          {en
            ? "Stored on this device. Sign in to keep it with your account."
            : "এই ডিভাইসে সংরক্ষিত। সাইন ইন করলে অ্যাকাউন্টে থাকবে।"}
        </AppText>
      </View>
    </Screen>
  );
}

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { t } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";
import { useAuth } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import { RADIUS, TYPE } from "@/lib/design/tokens";

import { AppText, IconName, Image, nutriScanMark, useElevation, usePalette } from "./base";

/* ------------------------------------------------------------------ */
/* Header actions                                                      */
/* ------------------------------------------------------------------ */

export function HeaderActions() {
  const { language } = useNutriScan();
  const colors = usePalette();
  const shadow = useElevation();
  const router = useRouter();
  const auth = useAuth();
  const notifications = trpc.me.notifications.useQuery(undefined, {
    enabled: Boolean(auth.session),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const unread = (notifications.data ?? []).filter((n) => !n.readAt).length;
  const en = language === "en";

  const button = (icon: IconName, label: string, onPress: () => void, dot = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: colors.card,
          borderColor: colors.line,
          ...shadow.subtle,
          opacity: pressed ? 0.72 : 1,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={colors.ink} />
      {dot ? (
        <View
          style={{
            position: "absolute",
            top: 7,
            right: 7,
            width: 9,
            height: 9,
            borderRadius: 5,
            backgroundColor: colors.clay,
            borderWidth: 1.5,
            borderColor: colors.card,
          }}
        />
      ) : null}
    </Pressable>
  );

  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {button(
        "bell-outline",
        unread
          ? en
            ? `Notifications, ${unread} unread`
            : `বিজ্ঞপ্তি, ${unread}টি না পড়া`
          : en
            ? "Notifications"
            : "বিজ্ঞপ্তি",
        () => router.push("/account/notifications" as never),
        unread > 0,
      )}
      {button(
        "cog-outline",
        en ? "Settings, language and theme" : "সেটিংস, ভাষা ও থিম",
        () => router.push("/account/settings"),
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Page header                                                         */
/* ------------------------------------------------------------------ */

export function PageHeader({
  title,
  subtitle,
  right,
  back,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  back?: () => void;
}) {
  const { language } = useNutriScan();
  const colors = usePalette();
  const shadow = useElevation();

  const backButton = back ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={language === "en" ? "Go back" : "ফিরে যান"}
      onPress={back}
      hitSlop={6}
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: colors.card,
          borderColor: colors.line,
          ...shadow.subtle,
          opacity: pressed ? 0.72 : 1,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        },
      ]}
    >
      <MaterialCommunityIcons name="arrow-left" size={20} color={colors.ink} />
    </Pressable>
  ) : null;

  if (back) {
    return (
      <View style={{ gap: 12 }}>
        <View style={styles.brandRow}>
          {backButton}
          <AppText display weight="semibold" numberOfLines={2} style={styles.backTitle}>
            {title}
          </AppText>
          {right}
        </View>
        {subtitle ? (
          <AppText style={{ color: colors.muted, fontSize: 13.5, lineHeight: 20 }}>{subtitle}</AppText>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ gap: 18 }}>
      <View style={styles.brandRow}>
        <View
          style={[
            styles.mark,
            { backgroundColor: colors.greenSoft, borderColor: colors.line, ...shadow.subtle },
          ]}
        >
          <Image source={nutriScanMark} resizeMode="cover" style={styles.markImage} />
        </View>
        <View style={{ flex: 1, minWidth: 44 }}>
          <AppText display weight="semibold" style={styles.brandName}>
            {t(language, "brand")}
          </AppText>
        </View>
        {right ?? <HeaderActions />}
      </View>
      {title ? (
        <View style={{ gap: 7 }}>
          <AppText display weight="semibold" style={styles.title}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText style={{ color: colors.muted, fontSize: 13.5, lineHeight: 20 }}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      ) : subtitle ? (
        <AppText style={{ color: colors.muted, fontSize: 13.5, lineHeight: 20 }}>{subtitle}</AppText>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Section heading                                                     */
/* ------------------------------------------------------------------ */

export function SectionHeading({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const colors = usePalette();
  return (
    <View style={styles.sectionHeading}>
      <View style={[styles.sectionBar, { backgroundColor: colors.green }]} />
      <AppText display weight="semibold" style={styles.sectionTitle} numberOfLines={2}>
        {title}
      </AppText>
      {action && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action}
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => [
            styles.sectionAction,
            {
              backgroundColor: colors.greenSoft,
              opacity: pressed ? 0.7 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}
        >
          <AppText weight="semibold" style={{ color: colors.green, fontSize: 12, lineHeight: 16 }}>
            {action}
          </AppText>
          <MaterialCommunityIcons name="arrow-right" size={13} color={colors.green} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  mark: {
    width: 38,
    height: 38,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  markImage: { width: 38, height: 38 },
  brandName: { fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  title: { fontSize: TYPE.display.fontSize, lineHeight: TYPE.display.lineHeight, letterSpacing: -0.5 },
  backTitle: { fontSize: 21, lineHeight: 28, letterSpacing: -0.3, flex: 1 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 10 },
  sectionBar: { width: 4, height: 20, borderRadius: 2 },
  sectionTitle: { fontSize: 19, lineHeight: 26, letterSpacing: -0.25, flex: 1 },
  sectionAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: RADIUS.pill,
  },
});

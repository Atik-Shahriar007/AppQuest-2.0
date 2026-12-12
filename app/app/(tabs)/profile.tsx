import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  AppText,
  Card,
  IconTile,
  PageHeader,
  Pill,
  PremiumBadge,
  Screen,
  SectionHeading,
  usePalette,
} from "@/components/nutriscan-ui";
import { t } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";
import { useAuth } from "@/lib/auth";

type MenuRowProps = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle?: string;
  tone?: "green" | "amber";
  right?: React.ReactNode;
  onPress?: () => void;
};

function MenuRow({
  icon,
  title,
  subtitle,
  tone = "green",
  right,
  onPress,
}: MenuRowProps) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 10,
        minHeight: 52,
        opacity: pressed && onPress ? 0.82 : 1,
      })}
    >
      <IconTile icon={icon} tone={tone} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText weight="medium" style={{ fontSize: 15 }}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText
            style={{ color: palette.muted, fontSize: 12, lineHeight: 16 }}
          >
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right ?? (
        <MaterialCommunityIcons
          name="chevron-right"
          size={20}
          color={palette.muted}
        />
      )}
    </Pressable>
  );
}

export default function ProfileHubScreen() {
  const router = useRouter();
  const auth = useAuth();
  const palette = usePalette();
  const {
    language,
    profile,
    demoAccount,
    isAuthenticated,
    isPremium,
    halalMode,
    setHalalMode,
    childSafeMode,
    setChildSafeMode,
    compareIds,
  } = useNutriScan();

  const displayName = profile.displayName.trim() || demoAccount.name;
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <Screen contentStyle={{ gap: 18 }}>
      <PageHeader title={t(language, "profile")} />

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: palette.neutralSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {initials ? (
              <AppText display
                weight="semibold"
                style={{ fontSize: 20, color: palette.ink }}
              >
                {initials}
              </AppText>
            ) : (
              <MaterialCommunityIcons
                name="account-outline"
                size={28}
                color={palette.green}
              />
            )}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <AppText weight="semibold" style={{ fontSize: 17 }}>
                {displayName}
              </AppText>
              {isPremium ? <PremiumBadge /> : null}
            </View>
            {isAuthenticated ? (
              <AppText style={{ color: palette.muted, fontSize: 12 }}>
                {demoAccount.email}
              </AppText>
            ) : null}
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 20 }}>
          <Pressable accessibilityRole="button" onPress={() => router.push("/account/health-profile")} style={({ pressed }) => ({ minHeight: 36, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
            <AppText weight="semibold" style={{ fontSize: 14, color: palette.green }}>
              {language === "en" ? "Edit profile" : "প্রোফাইল সম্পাদনা"}
            </AppText>
          </Pressable>
          {auth.session ? (
            <Pressable accessibilityRole="button" onPress={() => void auth.signOut()} style={({ pressed }) => ({ minHeight: 36, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
              <AppText weight="semibold" style={{ fontSize: 14, color: palette.muted }}>
                {language === "en" ? "Sign out" : "সাইন আউট"}
              </AppText>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => router.push("/onboarding")} style={({ pressed }) => ({ minHeight: 36, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
              <AppText weight="semibold" style={{ fontSize: 14, color: palette.green }}>
                {language === "en" ? "Sign in or create account" : "সাইন ইন বা অ্যাকাউন্ট খুলুন"}
              </AppText>
            </Pressable>
          )}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeading
          title={language === "en" ? "My health" : "আমার স্বাস্থ্য"}
        />
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <MenuRow
            icon="account-heart-outline"
            title={t(language, "healthProfile")}
            subtitle={
              language === "en"
                ? "Food, skin, hair and oral care"
                : "খাদ্য, ত্বক, চুল ও মুখের যত্ন"
            }
            onPress={() => router.push("/account/health-profile")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="target-account"
            title={t(language, "nutritionGoals")}
            
            onPress={() => router.push("/account/nutrition-goals")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="food-apple-outline"
            title={t(language, "viewFoodPreferences")}
            
            onPress={() => router.push("/account/preferences")}
          />
        </Card>
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeading
          title={language === "en" ? "My stuff" : "আমার তালিকা"}
        />
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <MenuRow
            icon="star-outline"
            title={language === "en" ? "Favorites" : "পছন্দের পণ্য"}
            
            onPress={() => router.push("/(tabs)/history")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="history"
            title={t(language, "history")}
            
            onPress={() => router.push("/(tabs)/history")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="lightbulb-on-outline"
            title={language === "en" ? "Tips for me" : "আমার জন্য টিপস"}
            onPress={() => router.push("/account/tips")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="calendar-clock-outline"
            title={
              language === "en" ? "Expiry reminders" : "মেয়াদের রিমাইন্ডার"
            }
            
            onPress={() => router.push("/account/expiry-reminders")}
          />
        </Card>
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeading title={language === "en" ? "Features" : "ফিচারসমূহ"} />
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <MenuRow
            icon="compare-horizontal"
            title={t(language, "compareProducts")}
            
            right={
              compareIds.length > 0 ? (
                <Pill tone="green">{compareIds.length}/2</Pill>
              ) : undefined
            }
            onPress={() => router.push("/compare")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="crown-outline"
            tone="amber"
            title={t(language, "premium")}
            subtitle={
              language === "en"
                ? "BDT 29 a month. More Nouri messages and full comparisons"
                : "মাসে ২৯ টাকা। আরও নৌরি বার্তা ও পূর্ণ তুলনা"
            }
            onPress={() => router.push("/account/premium")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="shield-check-outline"
            title={t(language, "halalMode")}
            subtitle={t(language, "halalModeDescription")}
            right={
              <Pill tone={halalMode ? "green" : "neutral"}>
                {halalMode
                  ? language === "en"
                    ? "On"
                    : "চালু"
                  : language === "en"
                    ? "Off"
                    : "বন্ধ"}
              </Pill>
            }
            onPress={() => setHalalMode(!halalMode)}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="baby-face-outline"
            title={t(language, "childSafeMode")}
            subtitle={
              language === "en"
                ? "Hide products marked not suitable for children"
                : "শিশুদের জন্য অনুপযুক্ত পণ্য লুকান"
            }
            right={
              <Pill tone={childSafeMode ? "green" : "neutral"}>
                {childSafeMode
                  ? language === "en"
                    ? "On"
                    : "চালু"
                  : language === "en"
                    ? "Off"
                    : "বন্ধ"}
              </Pill>
            }
            onPress={() => setChildSafeMode(!childSafeMode)}
          />
        </Card>
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeading title={language === "en" ? "Explore" : "আরও দেখুন"} />
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <MenuRow
            icon="lightbulb-on-outline"
            title={t(language, "openNutriFacts")}
            
            onPress={() => router.push("/(tabs)/nutrifacts")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="podium-gold"
            title={t(language, "community")}
            
            onPress={() => router.push("/(tabs)/community")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="camera-plus-outline"
            title={t(language, "contribute")}
            
            onPress={() => router.push("/(tabs)/contribute")}
          />
        </Card>
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeading title={language === "en" ? "App" : "অ্যাপ"} />
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <MenuRow
            icon="cog-outline"
            title={language === "en" ? "Settings" : "সেটিংস"}
            
            onPress={() => router.push("/account/settings")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="heart-outline"
            title={t(language, "support")}
            
            onPress={() => router.push("/(tabs)/support")}
          />
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <MenuRow
            icon="information-outline"
            title={language === "en" ? "About" : "সম্পর্কে"}
            subtitle={language === "en" ? "A nutrition guide, not medical advice" : "পুষ্টি নির্দেশিকা, চিকিৎসা পরামর্শ নয়"}
            right={<View />}
          />
        </Card>
      </View>

      <AppText
        style={{
          color: palette.muted,
          textAlign: "center",
          fontSize: 12,
          paddingBottom: 8,
        }}
      >
        NutriScan · NQSS v1.1
      </AppText>
    </Screen>
  );
}

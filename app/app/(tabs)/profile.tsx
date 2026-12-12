import { useState } from "react";
import { useRouter } from "expo-router";
import { Image, Platform, Pressable, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useAuth } from "@/lib/auth";
import {
  AppText,
  Card,
  GradientPanel,
  ListRow,
  PageHeader,
  Pill,
  PremiumBadge,
  PrimaryButton,
  SecondaryButton,
  Sheet,
  Screen,
  SectionHeading,
  StatTile,
  useGradients,
  usePalette,
} from "@/components/nutriscan-ui";
import { RADIUS } from "@/lib/design/tokens";
import { t } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";

export default function ProfileHubScreen() {
  const router = useRouter();
  const auth = useAuth();
  const palette = usePalette();
  const gradients = useGradients();
  const {
    language,
    profile,
    avatarUri,
    setAvatarUri,
    demoAccount,
    isAuthenticated,
    isPremium,
    halalMode,
    setHalalMode,
    childSafeMode,
    setChildSafeMode,
    compareIds,
    favorites,
    history,
  } = useNutriScan();

  const en = language === "en";
  const [photoSheet, setPhotoSheet] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const displayName = profile.displayName.trim() || demoAccount.name;

  const choosePhoto = async () => {
    setPhotoError(null);
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setPhotoError(en ? "Photo access is off. Allow it in settings to pick a photo." : "ছবির অনুমতি বন্ধ। সেটিংসে অনুমতি দিয়ে ছবি বাছুন।");
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
        base64: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.base64) {
        setPhotoError(en ? "That photo could not be read. Try another one." : "ছবিটি পড়া যায়নি। অন্য ছবি চেষ্টা করুন।");
        return;
      }
      if (asset.base64.length > 2_500_000) {
        setPhotoError(en ? "That photo is too large. Pick a smaller one." : "ছবিটি খুব বড়। ছোট ছবি বাছুন।");
        return;
      }
      const mime =
        asset.mimeType === "image/png"
          ? "image/png"
          : asset.mimeType === "image/webp"
            ? "image/webp"
            : "image/jpeg";
      setAvatarUri(`data:${mime};base64,${asset.base64}`);
      setPhotoSheet(false);
    } catch {
      setPhotoError(en ? "Could not open your photos. Try again." : "ছবি খোলা যায়নি। আবার চেষ্টা করুন।");
    }
  };

  const removePhoto = () => {
    setAvatarUri(null);
    setPhotoSheet(false);
  };
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <Screen contentStyle={{ gap: 20 }}>
      <PageHeader title={t(language, "profile")} />

      <GradientPanel colors={gradients.hero} radius={RADIUS.xxl} style={{ padding: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={en ? "Change profile photo" : "প্রোফাইল ছবি বদলান"}
            onPress={() => setPhotoSheet(true)}
            hitSlop={6}
            style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
          >
            <View
              style={{
                width: 66,
                height: 66,
                borderRadius: 22,
                backgroundColor: palette.heroBorder,
                borderWidth: 1,
                borderColor: palette.heroBorder,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  resizeMode="cover"
                  style={{ width: 66, height: 66, borderRadius: 22 }}
                />
              ) : initials ? (
                <AppText display weight="bold" style={{ fontSize: 23, color: palette.heroInk }}>
                  {initials}
                </AppText>
              ) : (
                <MaterialCommunityIcons name="account-outline" size={28} color={palette.heroInk} />
              )}
              <View
                style={{
                  position: "absolute",
                  right: -4,
                  bottom: -4,
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: palette.heroSurface,
                  borderWidth: 1,
                  borderColor: palette.line,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <MaterialCommunityIcons name="camera-plus-outline" size={13} color={palette.green} />
              </View>
            </View>
          </Pressable>
          <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <AppText display weight="semibold" style={{ fontSize: 21, lineHeight: 27, color: palette.heroInk }}>
                {displayName}
              </AppText>
              {isPremium ? <PremiumBadge /> : null}
            </View>
            <AppText style={{ color: palette.heroMuted, fontSize: 12.5 }}>
              {isAuthenticated
                ? demoAccount.email
                : en
                  ? "Browsing on this device"
                  : "এই ডিভাইসে দেখছেন"}
            </AppText>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/account/health-profile")}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 44,
              borderRadius: RADIUS.md,
              backgroundColor: palette.heroSurface,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 7,
              opacity: pressed ? 0.9 : 1,
            })}
          >
            <MaterialCommunityIcons name="account-edit-outline" size={17} color={palette.green} />
            <AppText weight="semibold" style={{ fontSize: 13.5, color: palette.green }}>
              {en ? "Edit profile" : "প্রোফাইল সম্পাদনা"}
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              auth.session ? void auth.signOut() : router.push("/onboarding")
            }
            style={({ pressed }) => ({
              minHeight: 44,
              paddingHorizontal: 16,
              borderRadius: RADIUS.md,
              borderWidth: 1,
              borderColor: palette.heroBorder,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <AppText weight="semibold" style={{ fontSize: 13.5, color: palette.heroInk }}>
              {auth.session ? (en ? "Sign out" : "সাইন আউট") : en ? "Sign in" : "সাইন ইন"}
            </AppText>
          </Pressable>
        </View>
      </GradientPanel>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <StatTile
          label={en ? "Scans" : "স্ক্যান"}
          value={String(history.length)}
          icon="history"
          tone="green"
        />
        <StatTile
          label={en ? "Favorites" : "পছন্দ"}
          value={String(favorites.length)}
          icon="star-outline"
          tone="amber"
        />
        <StatTile
          label={en ? "Compare" : "তুলনা"}
          value={`${compareIds.length}/2`}
          icon="compare-horizontal"
          tone="neutral"
        />
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeading title={en ? "My health" : "আমার স্বাস্থ্য"} />
        <Card style={{ paddingVertical: 2, paddingHorizontal: 14, gap: 0 }}>
          <ListRow
            first
            icon="account-heart-outline"
            title={t(language, "healthProfile")}
            subtitle={en ? "Food, skin, hair and oral care" : "খাদ্য, ত্বক, চুল ও মুখের যত্ন"}
            onPress={() => router.push("/account/health-profile")}
          />
          <ListRow
            icon="target-account"
            title={t(language, "nutritionGoals")}
            onPress={() => router.push("/account/nutrition-goals")}
          />
          <ListRow
            icon="food-apple-outline"
            title={t(language, "viewFoodPreferences")}
            onPress={() => router.push("/account/preferences")}
          />
        </Card>
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeading title={en ? "My stuff" : "আমার তালিকা"} />
        <Card style={{ paddingVertical: 2, paddingHorizontal: 14, gap: 0 }}>
          <ListRow
            first
            icon="star-outline"
            tone="amber"
            title={en ? "Favorites" : "পছন্দের পণ্য"}
            subtitle={en ? `${favorites.length} saved` : `${favorites.length}টি সংরক্ষিত`}
            onPress={() => router.push("/(tabs)/history")}
          />
          <ListRow
            icon="history"
            title={t(language, "history")}
            onPress={() => router.push("/(tabs)/history")}
          />
          <ListRow
            icon="lightbulb-on-outline"
            tone="amber"
            title={en ? "Tips for me" : "আমার জন্য টিপস"}
            onPress={() => router.push("/account/tips")}
          />
          <ListRow
            icon="calendar-clock-outline"
            title={en ? "Expiry reminders" : "মেয়াদের রিমাইন্ডার"}
            onPress={() => router.push("/account/expiry-reminders")}
          />
        </Card>
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeading title={en ? "Features" : "ফিচারসমূহ"} />
        <Card style={{ paddingVertical: 2, paddingHorizontal: 14, gap: 0 }}>
          <ListRow
            first
            icon="compare-horizontal"
            title={t(language, "compareProducts")}
            onPress={() => router.push("/compare")}
            trailing={
              compareIds.length > 0 ? (
                <Pill tone="green">{`${compareIds.length}/2`}</Pill>
              ) : undefined
            }
          />
          <ListRow
            icon="crown-outline"
            tone="amber"
            title={t(language, "premium")}
            subtitle={
              en
                ? "BDT 29 a month. More Nouri messages and full comparisons"
                : "মাসে ২৯ টাকা। আরও নৌরি বার্তা ও পূর্ণ তুলনা"
            }
            onPress={() => router.push("/account/premium")}
          />
          <ListRow
            icon="shield-check-outline"
            title={t(language, "halalMode")}
            subtitle={t(language, "halalModeDescription")}
            onPress={() => setHalalMode(!halalMode)}
            trailing={
              <Pill tone={halalMode ? "green" : "neutral"}>
                {halalMode ? (en ? "On" : "চালু") : en ? "Off" : "বন্ধ"}
              </Pill>
            }
          />
          <ListRow
            icon="baby-face-outline"
            title={t(language, "childSafeMode")}
            subtitle={en ? "Hide products marked not suitable for children" : "শিশুদের জন্য অনুপযুক্ত পণ্য লুকান"}
            onPress={() => setChildSafeMode(!childSafeMode)}
            trailing={
              <Pill tone={childSafeMode ? "green" : "neutral"}>
                {childSafeMode ? (en ? "On" : "চালু") : en ? "Off" : "বন্ধ"}
              </Pill>
            }
          />
        </Card>
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeading title={en ? "Explore" : "আরও দেখুন"} />
        <Card style={{ paddingVertical: 2, paddingHorizontal: 14, gap: 0 }}>
          <ListRow
            first
            icon="lightbulb-on-outline"
            tone="amber"
            title={t(language, "openNutriFacts")}
            onPress={() => router.push("/(tabs)/nutrifacts")}
          />
          <ListRow
            icon="podium-gold"
            tone="accent"
            title={t(language, "community")}
            onPress={() => router.push("/(tabs)/community")}
          />
          <ListRow
            icon="camera-plus-outline"
            title={t(language, "contribute")}
            onPress={() => router.push("/(tabs)/contribute")}
          />
        </Card>
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeading title={en ? "App" : "অ্যাপ"} />
        <Card style={{ paddingVertical: 2, paddingHorizontal: 14, gap: 0 }}>
          <ListRow
            first
            icon="cog-outline"
            title={en ? "Settings" : "সেটিংস"}
            onPress={() => router.push("/account/settings")}
          />
          <ListRow
            icon="heart-outline"
            tone="clay"
            title={t(language, "support")}
            onPress={() => router.push("/(tabs)/support")}
          />
          <ListRow
            icon="information-outline"
            title={en ? "About" : "সম্পর্কে"}
            subtitle={en ? "A nutrition guide, not medical advice" : "পুষ্টি নির্দেশিকা, চিকিৎসা পরামর্শ নয়"}
            trailing={<View />}
          />
        </Card>
      </View>

      <Sheet
        visible={photoSheet}
        onClose={() => setPhotoSheet(false)}
        title={en ? "Profile photo" : "প্রোফাইল ছবি"}
        subtitle={
          en
            ? "A photo stays on this device with your profile."
            : "ছবিটি এই ডিভাইসেই আপনার প্রোফাইলের সঙ্গে থাকবে।"
        }
      >
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 18,
              backgroundColor: palette.greenSoft,
              borderWidth: 1,
              borderColor: palette.line,
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} resizeMode="cover" style={{ width: 56, height: 56 }} />
            ) : (
              <AppText display weight="bold" style={{ fontSize: 20 }}>
                {initials || "N"}
              </AppText>
            )}
          </View>
          <AppText style={{ flex: 1, color: palette.muted, fontSize: 12.5, lineHeight: 18 }}>
            {en
              ? "Leave it as your initials, or pick a square photo."
              : "নামের আদ্যক্ষর রাখুন, অথবা একটি বর্গাকার ছবি বাছুন।"}
          </AppText>
        </View>

        {photoError ? (
          <AppText style={{ color: palette.clayInk, fontSize: 12.5, lineHeight: 18 }}>
            {photoError}
          </AppText>
        ) : null}

        <PrimaryButton
          title={avatarUri ? (en ? "Choose another photo" : "অন্য ছবি বাছুন") : en ? "Choose a photo" : "ছবি বাছুন"}
          icon="image-plus"
          onPress={() => void choosePhoto()}
        />
        {avatarUri ? (
          <SecondaryButton
            title={en ? "Remove photo" : "ছবি সরান"}
            icon="trash-can-outline"
            onPress={removePhoto}
          />
        ) : null}
        <SecondaryButton
          title={en ? "Cancel" : "বাতিল"}
          onPress={() => setPhotoSheet(false)}
        />
      </Sheet>

      <AppText style={{ color: palette.muted, textAlign: "center", fontSize: 11.5, paddingBottom: 6 }}>
        NutriScan · NQSS v1.1
      </AppText>
    </Screen>
  );
}

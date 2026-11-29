import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  AppText,
  Card,
  PageHeader,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionHeading,
  usePalette,
} from "@/components/nutriscan-ui";
import { useNutriScan } from "@/lib/nutriscan-state";
import { useAuth } from "@/lib/auth";
import { trpc } from "@/lib/trpc";

export default function SettingsScreen() {
  const router = useRouter();
  const auth = useAuth();
  const signedIn = Boolean(auth.session);
  const sms = trpc.premium.smsAlerts.status.useQuery(undefined, {
    enabled: signedIn,
  });
  const whoami = trpc.me.whoami.useQuery(undefined, { enabled: signedIn });
  const enableSms = trpc.premium.smsAlerts.enable.useMutation({
    onSuccess: () => sms.refetch(),
  });
  const disableSms = trpc.premium.smsAlerts.disable.useMutation({
    onSuccess: () => sms.refetch(),
  });
  const [smsConsent, setSmsConsent] = useState(false);
  const palette = usePalette();
  const {
    language,
    setLanguage,
    appearance,
    setAppearance,
    clearHistory,
    updateProfile,
    setHealthProfile,
    setHalalMode,
    setChildSafeMode,
  } = useNutriScan();

  const [confirmAction, setConfirmAction] = useState<
    "history" | "preferences" | null
  >(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleConfirm = () => {
    if (confirmAction === "history") {
      clearHistory();
      setStatusMessage(
        language === "en"
          ? "Scan history cleared."
          : "স্ক্যান ইতিহাস মুছে ফেলা হয়েছে।",
      );
    } else if (confirmAction === "preferences") {
      updateProfile({ displayName: "", district: "" });
      setHealthProfile({
        age: "24",
        gender: "prefer-not-to-say",
        country: "Bangladesh",
        healthConditions: [],
        dietaryRestrictions: [],
        foodAllergies: [],
        foodIntolerances: [],
        nutritionGoals: ["balanced-nutrition"],
        avoidFoods: [],
      });
      setHalalMode(false);
      setChildSafeMode(false);
      setStatusMessage(
        language === "en"
          ? "Preferences reset to defaults."
          : "পছন্দসমূহ ডিফল্টে রিসেট করা হয়েছে।",
      );
    }
    setConfirmAction(null);
  };

  return (
    <Screen contentStyle={{ gap: 16 }}>
      <PageHeader
        title={language === "en" ? "Settings" : "সেটিংস"}
        back={() => router.back()}
      />

      {/* First on the screen: the two settings people look for most. */}
      <View style={{ gap: 4 }}>
        <SettingSwitch
          icon="translate"
          label={language === "en" ? "Language" : "ভাষা"}
          options={[
            { value: "en", label: "English" },
            { value: "bn", label: "বাংলা" },
          ]}
          value={language}
          onChange={(v) => setLanguage(v as "en" | "bn")}
        />
        <SettingSwitch
          icon={appearance === "dark" ? "weather-night" : "weather-sunny"}
          label={language === "en" ? "Appearance" : "থিম"}
          options={[
            { value: "light", label: language === "en" ? "Light" : "লাইট" },
            { value: "dark", label: language === "en" ? "Dark" : "ডার্ক" },
          ]}
          value={appearance}
          onChange={(v) => setAppearance(v as "light" | "dark")}
        />
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeading
          title={
            language === "en" ? "Food safety alerts" : "খাদ্য নিরাপত্তা সতর্কতা"
          }
        />
        <Card style={{ gap: 10 }}>
          <AppText style={{ fontSize: 12 }}>
            {language === "en"
              ? "In-app and push alerts are free and on for everyone: you are told when a product you scanned or saved is recalled by a verified source."
              : "অ্যাপ ও পুশ সতর্কতা সবার জন্য বিনামূল্যে চালু: আপনার স্ক্যান বা সংরক্ষিত পণ্য যাচাইকৃত উৎসে প্রত্যাহার হলে জানানো হবে।"}
          </AppText>
          {!signedIn ? (
            <SecondaryButton
              title={
                language === "en"
                  ? "Sign in for alerts"
                  : "সতর্কতার জন্য সাইন ইন করুন"
              }
              icon="login"
              onPress={() => router.push("/onboarding")}
            />
          ) : sms.data?.enabled ? (
            <>
              <AppText
                weight="semibold"
                style={{ fontSize: 12, color: palette.green }}
              >
                {language === "en"
                  ? "SMS alerts are on (BDT 2 per SMS)."
                  : "এসএমএস সতর্কতা চালু (প্রতি এসএমএস ৳২)।"}
              </AppText>
              <SecondaryButton
                title={
                  language === "en"
                    ? "Turn off SMS alerts"
                    : "এসএমএস সতর্কতা বন্ধ করুন"
                }
                icon="message-off-outline"
                onPress={() => disableSms.mutate()}
              />
            </>
          ) : sms.data && !sms.data.hasLinkedNumber ? (
            <AppText style={{ fontSize: 12, color: palette.muted }}>
              {language === "en"
                ? "SMS alerts need a linked Banglalink number. Your number is linked when you subscribe to Premium or buy a pass."
                : "এসএমএস সতর্কতার জন্য বাংলালিংক নম্বর যুক্ত থাকতে হবে। প্রিমিয়াম নিলে বা পাস কিনলে নম্বর যুক্ত হয়।"}
            </AppText>
          ) : sms.data ? (
            <>
              <AppText style={{ fontSize: 12, color: palette.muted }}>
                {sms.data.disclosure}
              </AppText>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: smsConsent }}
                onPress={() => setSmsConsent(!smsConsent)}
                style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
              >
                <MaterialCommunityIcons
                  name={
                    smsConsent ? "checkbox-marked" : "checkbox-blank-outline"
                  }
                  size={20}
                  color={palette.green}
                />
                <AppText style={{ fontSize: 12, flex: 1 }}>
                  {language === "en"
                    ? "I agree to pay BDT 2 for each alert SMS."
                    : "প্রতিটি সতর্কতা এসএমএসের জন্য ৳২ দিতে আমি সম্মত।"}
                </AppText>
              </Pressable>
              <SecondaryButton
                title={
                  language === "en"
                    ? "Turn on SMS alerts"
                    : "এসএমএস সতর্কতা চালু করুন"
                }
                icon="message-alert-outline"
                onPress={() => {
                  if (smsConsent)
                    enableSms.mutate({ acceptedDisclosure: true });
                }}
              />
            </>
          ) : null}
        </Card>
      </View>

      {whoami.data?.isAdmin ? (
        <SecondaryButton
          title={
            language === "en"
              ? "Team tools: review and recalls"
              : "টিম টুলস: পর্যালোচনা ও প্রত্যাহার"
          }
          icon="shield-account-outline"
          onPress={() => router.push("/account/admin" as never)}
        />
      ) : null}

      <View style={{ gap: 8 }}>
        <SectionHeading title={language === "en" ? "Data" : "ডেটা"} />
        <Card style={{ gap: 10 }}>
          <SecondaryButton
            title={
              language === "en" ? "Clear scan history" : "স্ক্যান ইতিহাস মুছুন"
            }
            icon="history"
            onPress={() => {
              setStatusMessage(null);
              setConfirmAction("history");
            }}
          />
          <SecondaryButton
            title={
              language === "en" ? "Reset preferences" : "পছন্দসমূহ রিসেট করুন"
            }
            icon="restore"
            onPress={() => {
              setStatusMessage(null);
              setConfirmAction("preferences");
            }}
          />
        </Card>
      </View>

      {confirmAction ? (
        <Card
          style={{
            gap: 12,
            backgroundColor: palette.amberSoft,
            borderColor: palette.amber,
          }}
        >
          <AppText
            weight="semibold"
            style={{ fontSize: 13, color: palette.amberInk }}
          >
            {confirmAction === "history"
              ? language === "en"
                ? "Clear all recent scan history from this device?"
                : "এই ডিভাইস থেকে সব সাম্প্রতিক স্ক্যান ইতিহাস মুছে ফেলবেন?"
              : language === "en"
                ? "Reset profile, health preferences, and modes to defaults?"
                : "প্রোফাইল, স্বাস্থ্য পছন্দ ও মোডগুলো ডিফল্টে রিসেট করবেন?"}
          </AppText>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <SecondaryButton
              title={language === "en" ? "Cancel" : "বাতিল"}
              onPress={() => setConfirmAction(null)}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title={language === "en" ? "Confirm" : "নিশ্চিত করুন"}
              onPress={handleConfirm}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      ) : null}

      {statusMessage ? (
        <Card
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: palette.greenSoft,
          }}
        >
          <MaterialCommunityIcons
            name="check-circle"
            size={20}
            color={palette.green}
          />
          <AppText
            weight="semibold"
            style={{ color: palette.green, fontSize: 13 }}
          >
            {statusMessage}
          </AppText>
        </Card>
      ) : null}

      <View style={{ gap: 8 }}>
        <SectionHeading title={language === "en" ? "About" : "সম্পর্কে"} />
        <Card style={{ gap: 8 }}>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <AppText style={{ color: palette.muted, fontSize: 12 }}>
              {language === "en" ? "App version" : "অ্যাপ সংস্করণ"}
            </AppText>
            <AppText weight="semibold" style={{ fontSize: 12 }}>
              NutriScan 1.0 (AppQuest 2.0 build)
            </AppText>
          </View>
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <AppText style={{ color: palette.muted, fontSize: 12 }}>
              {language === "en" ? "Build note" : "বিল্ড নোট"}
            </AppText>
            <AppText weight="semibold" style={{ fontSize: 12 }}>
              {language === "en"
                ? "Nutrition guide, not medical advice"
                : "পুষ্টি নির্দেশিকা, চিকিৎসা পরামর্শ নয়"}
            </AppText>
          </View>
          <View style={{ height: 1, backgroundColor: palette.line }} />
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <AppText style={{ color: palette.muted, fontSize: 12 }}>
              {language === "en" ? "Team" : "টিম"}
            </AppText>
            <AppText weight="semibold" style={{ fontSize: 12 }}>
              NutriScan Lab · Dhaka
            </AppText>
          </View>
        </Card>
      </View>
    </Screen>
  );
}

function SettingSwitch({
  icon,
  label,
  options,
  value,
  onChange,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  const palette = usePalette();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: palette.line,
      }}
    >
      <MaterialCommunityIcons name={icon} size={20} color={palette.muted} />
      <AppText weight="medium" style={{ flex: 1, fontSize: 15 }}>
        {label}
      </AppText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={{ flexDirection: "row", borderRadius: 8, borderWidth: 1, borderColor: palette.line, overflow: "hidden" }}
      >
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={{ minWidth: 72, minHeight: 36, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? palette.ink : "transparent" }}
            >
              <AppText weight="medium" style={{ fontSize: 14, color: on ? palette.paper : palette.ink }}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  AppText,
  Card,
  IconTile,
  PageHeader,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionHeading,
  usePalette,
} from "@/components/nutriscan-ui";
import { useNutriScan } from "@/lib/nutriscan-state";
import { RADIUS } from "@/lib/design/tokens";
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
  const testSms = trpc.premium.smsAlerts.test.useMutation({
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
      <View style={{ gap: 10 }}>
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
                  ? "SMS alerts are on. No separate NutriScan SMS charge."
                  : "এসএমএস সতর্কতা চালু। আলাদা এসএমএস চার্জ নেই।"}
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
          ) : sms.data && !sms.data.available ? (
            <AppText style={{ fontSize: 12, color: palette.muted }}>
              {language === "en"
                ? "SMS alerts require an active AppLink subscription. Open Profile → Premium to subscribe with a Banglalink OTP. A day pass is separate."
                : "এসএমএস পেতে প্রোফাইল → প্রিমিয়াম থেকে বাংলালিংক কোড দিয়ে মাসিক সাবস্ক্রিপশন চালু করুন। একদিনের পাস আলাদা।"}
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
                    ? "I agree to receive recall alerts by SMS."
                    : "আমি এসএমএসে পণ্য প্রত্যাহারের সতর্কতা পেতে সম্মত।"}
                </AppText>
              </Pressable>
              <SecondaryButton
                title={
                  language === "en"
                    ? "Turn on SMS alerts"
                    : "এসএমএস সতর্কতা চালু করুন"
                }
                icon="message-alert-outline"
                disabled={!smsConsent || enableSms.isPending}
                onPress={() => {
                  if (smsConsent)
                    enableSms.mutate({ acceptedDisclosure: true });
                }}
              />
            </>
          ) : null}
          {signedIn && sms.data?.available ? (
            <>
              <AppText style={{ fontSize: 12, color: palette.muted }}>
                {sms.data.simulated
                  ? language === "en"
                    ? "Local simulation. No real SMS."
                    : "স্থানীয় পরীক্ষা। আসল এসএমএস যাবে না।"
                  : sms.data.testDisclosure}
              </AppText>
              <SecondaryButton
                title={
                  language === "en"
                    ? "Send one test SMS"
                    : "একটি পরীক্ষামূলক এসএমএস পাঠান"
                }
                icon="message-text-outline"
                disabled={testSms.isPending}
                onPress={() => testSms.mutate({ acceptedDisclosure: true })}
              />
              {!sms.data.reportsEnabled ? (
                <AppText style={{ fontSize: 12 }}>
                  {language === "en"
                    ? "Check your phone for delivery. Receipt callbacks are not configured."
                    : "ফোনে এসএমএস এসেছে কি না দেখুন। ডেলিভারি রিপোর্ট চালু নেই।"}
                </AppText>
              ) : null}
              {sms.data.testStatus ? (
                <>
                  <AppText style={{ fontSize: 12 }}>
                    {language === "en" ? "Last test" : "সর্বশেষ পরীক্ষা"} ·{" "}
                    {sms.data.testStatus}
                    {["SUBMITTED", "ACCEPTED"].includes(sms.data.testStatus)
                      ? language === "en"
                        ? " · Delivery not yet confirmed"
                        : " · ডেলিভারি এখনও নিশ্চিত হয়নি"
                      : ""}
                  </AppText>
                  <SecondaryButton
                    title={
                      language === "en" ? "Check delivery" : "ডেলিভারি দেখুন"
                    }
                    onPress={() => void sms.refetch()}
                  />
                </>
              ) : null}
            </>
          ) : null}
          {signedIn &&
          (testSms.error ||
            enableSms.error ||
            disableSms.error ||
            sms.error) ? (
            <AppText style={{ fontSize: 12, color: palette.clay }}>
              {
                (
                  testSms.error ??
                  enableSms.error ??
                  disableSms.error ??
                  sms.error
                )?.message
              }
            </AppText>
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
  const active = value;

  return (
    <Card
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 11,
      }}
    >
      <IconTile icon={icon} tone="neutral" size={38} />
      <AppText weight="semibold" style={{ flex: 1, fontSize: 14.5 }}>
        {label}
      </AppText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={{
          flexDirection: "row",
          padding: 3,
          borderRadius: RADIUS.pill,
          backgroundColor: palette.surfaceAlt,
          borderWidth: 1,
          borderColor: palette.line,
          gap: 3,
        }}
      >
        {options.map((o) => {
          const on = o.value === active;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              hitSlop={4}
              style={{
                minWidth: 62,
                minHeight: 34,
                paddingHorizontal: 10,
                borderRadius: RADIUS.pill,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: on ? palette.card : "transparent",
                borderWidth: 1,
                borderColor: on ? palette.line : "transparent",
              }}
            >
              <AppText
                weight={on ? "semibold" : "medium"}
                style={{
                  fontSize: 12.5,
                  color: on ? palette.ink : palette.muted,
                }}
              >
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

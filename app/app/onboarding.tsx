import { useMemo, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AppText,
  ChipSelect,
  PrimaryButton,
  fontFamily,
  scoreFamily,
  usePalette,
} from "@/components/nutriscan-ui";
import { products, type Language } from "@/lib/nutriscan-data";
import { useNutriScan } from "@/lib/nutriscan-state";
import { useAuth } from "@/lib/auth";

const nutriScanMark = require("../assets/images/nutriscan-mark.png");

type Step = "welcome" | "shopping" | "health" | "account" | "ready";
const PROGRESS: Step[] = ["shopping", "health", "account"];
type L = { en: string; bn: string };
const o = (value: string, en: string, bn: string) => ({
  value,
  label: { en, bn },
});

const GOALS = [
  o("reduce-sugar", "Less sugar", "কম চিনি"),
  o("reduce-sodium", "Less salt", "কম লবণ"),
  o("less-processed", "Fewer additives", "কম অ্যাডিটিভ"),
  o("increase-protein", "More protein", "বেশি প্রোটিন"),
  o("limit-saturated-fat", "Less unhealthy fat", "কম অস্বাস্থ্যকর চর্বি"),
  o("improve-fiber", "More fibre", "বেশি আঁশ"),
];
const CONDITIONS = [
  o("diabetes", "Diabetes", "ডায়াবেটিস"),
  o("high-blood-pressure", "High blood pressure", "উচ্চ রক্তচাপ"),
  o("heart-disease", "Heart disease", "হৃদরোগ"),
  o("high-cholesterol", "High cholesterol", "উচ্চ কোলেস্টেরল"),
  o("kidney-disease", "Kidney disease", "কিডনি রোগ"),
  o("obesity", "Managing weight", "ওজন নিয়ন্ত্রণ"),
];
const ALLERGIES = [
  o("peanuts", "Peanuts", "চিনাবাদাম"),
  o("tree-nuts", "Tree nuts", "গাছের বাদাম"),
  o("milk-dairy", "Milk or dairy", "দুধ/দুগ্ধজাত"),
  o("eggs", "Eggs", "ডিম"),
  o("wheat-gluten", "Wheat or gluten", "গম/গ্লুটেন"),
  o("soy", "Soy", "সয়া"),
  o("fish", "Fish", "মাছ"),
  o("shellfish", "Shellfish", "শেলফিশ"),
];

const tick = () => {
  if (Platform.OS !== "web") void Haptics.selectionAsync();
};
const toggle = (list: string[], v: string) =>
  list.includes(v)
    ? list.filter((x) => x !== v)
    : [...list.filter((x) => x !== "none"), v];

/** The product used on the welcome screen: a real catalog record, so the numbers are true. */
function useHeroProduct() {
  return useMemo(() => {
    const p =
      products.find((x) => x.id === "pran-pranmango-fruit-drink") ??
      products.find((x) => x.score !== undefined);
    if (!p?.catalog) return null;
    const v = p.catalog.nutrition?.values;
    const sugar = v?.free_sugar_g?.value ?? v?.total_sugar_g?.value ?? null;
    const better = products
      .filter(
        (x) =>
          x.catalog?.group === p.catalog?.group &&
          (x.score ?? 0) > (p.score ?? 0),
      )
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
    return { p, sugar, better };
  }, []);
}

function Title({ title, body }: { title: string; body?: string }) {
  const palette = usePalette();
  return (
    <View style={{ gap: 8 }}>
      <AppText display weight="semibold" style={{ fontSize: 26, lineHeight: 33 }}>
        {title}
      </AppText>
      {body ? (
        <AppText style={{ fontSize: 15, lineHeight: 22, color: palette.muted }}>
          {body}
        </AppText>
      ) : null}
    </View>
  );
}

function SwitchRow({
  icon,
  title,
  body,
  value,
  onChange,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  body: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => {
        tick();
        onChange(!value);
      }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 16,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: value ? palette.green : palette.line,
        backgroundColor: value ? palette.greenSoft : palette.card,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <MaterialCommunityIcons
        name={icon}
        size={22}
        color={value ? palette.green : palette.muted}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText weight="semibold" style={{ fontSize: 15 }}>
          {title}
        </AppText>
        <AppText style={{ fontSize: 13, lineHeight: 18, color: palette.muted }}>
          {body}
        </AppText>
      </View>
      <MaterialCommunityIcons
        name={value ? "checkbox-marked" : "checkbox-blank-outline"}
        size={22}
        color={value ? palette.green : palette.line}
      />
    </Pressable>
  );
}

function Label({ children }: { children: string }) {
  return (
    <AppText weight="semibold" style={{ fontSize: 14, marginBottom: -4 }}>
      {children}
    </AppText>
  );
}

export default function OnboardingScreen() {
  const router = useRouter();
  const palette = usePalette();
  const auth = useAuth();
  const {
    language,
    setLanguage,
    halalMode,
    setHalalMode,
    childSafeMode,
    setChildSafeMode,
    healthProfile,
    setHealthProfile,
    setHasCompletedOnboarding,
    updateProfile,
  } = useNutriScan();
  const en = language === "en";
  const tr = (l: L) => l[language];
  const hero = useHeroProduct();

  const [step, setStep] = useState<Step>("welcome");
  const [authMode, setAuthMode] = useState<"register" | "signin">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  const goals = healthProfile.nutritionGoals.filter(
    (g) => g !== "balanced-nutrition",
  );
  const conditions = healthProfile.healthConditions.filter((c) => c !== "none");
  const allergies = healthProfile.foodAllergies.filter((a) => a !== "none");

  const finish = (then?: "/scan" | "/(tabs)/nouri") => {
    setHasCompletedOnboarding(true);
    router.replace("/(tabs)");
    if (then) setTimeout(() => router.push(then), 50);
  };

  const submit = async () => {
    setError(null);
    setNotice(null);
    if (
      !email.trim() ||
      !password ||
      (authMode === "register" && !name.trim())
    ) {
      setError(
        en
          ? "Fill in every field to continue."
          : "চালিয়ে যেতে সব ঘর পূরণ করুন।",
      );
      return;
    }
    if (authMode === "register" && password.length < 6) {
      setError(
        en
          ? "Use at least 6 characters for the password."
          : "পাসওয়ার্ড অন্তত ৬ অক্ষরের দিন।",
      );
      return;
    }
    setBusy(true);
    const r =
      authMode === "register"
        ? await auth.signUp(name, email, password)
        : await auth.signIn(email, password);
    setBusy(false);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    if (authMode === "register") updateProfile({ displayName: name.trim() });
    if ("needsEmailConfirmation" in r && r.needsEmailConfirmation) {
      setAuthMode("signin");
      setNotice(
        en
          ? "Account created. Tap the link we emailed you, then sign in here."
          : "অ্যাকাউন্ট তৈরি হয়েছে। ইমেইলের লিংকে ট্যাপ করে এখানে সাইন ইন করুন।",
      );
      return;
    }
    setSignedIn(true);
    setStep("ready");
  };

  const input = {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    paddingHorizontal: 14,
    color: palette.ink,
    fontFamily: fontFamily(language),
    fontSize: 15,
  } as const;

  const progressIndex = PROGRESS.indexOf(step);
  const back = () => {
    const order: Step[] = ["welcome", "shopping", "health", "account", "ready"];
    setError(null);
    setStep(order[Math.max(0, order.indexOf(step) - 1)]);
  };

  // ---------- pieces ----------
  const LanguageSwitch = (
    <View
      style={{
        flexDirection: "row",
        borderRadius: 8,
        borderWidth: 1,
        borderColor: palette.line,
        overflow: "hidden",
      }}
    >
      {(["en", "bn"] as Language[]).map((l) => {
        const on = language === l;
        return (
          <Pressable
            key={l}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={l === "en" ? "English" : "বাংলা"}
            onPress={() => setLanguage(l)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              backgroundColor: on ? palette.ink : "transparent",
            }}
          >
            <AppText
              weight="medium"
              style={{ fontSize: 13, color: on ? palette.paper : palette.ink }}
            >
              {l === "en" ? "English" : "বাংলা"}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );

  const TopBar = (
    <View style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: 40,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en ? "Back" : "পেছনে"}
          onPress={back}
          hitSlop={8}
          style={{ width: 40, height: 40, justifyContent: "center" }}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={22}
            color={palette.ink}
          />
        </Pressable>
        <AppText
          style={{
            fontSize: 13,
            color: palette.muted,
            fontVariant: ["tabular-nums"],
          }}
        >
          {en
            ? `Step ${progressIndex + 1} of ${PROGRESS.length}`
            : `ধাপ ${progressIndex + 1}/${PROGRESS.length}`}
        </AppText>
        {step === "account" ? (
          <View style={{ width: 40 }} />
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => setStep(step === "shopping" ? "health" : "account")}
            hitSlop={8}
          >
            <AppText
              weight="medium"
              style={{ fontSize: 14, color: palette.muted }}
            >
              {en ? "Skip" : "বাদ দিন"}
            </AppText>
          </Pressable>
        )}
      </View>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {PROGRESS.map((s, i) => (
          <View
            key={s}
            style={{
              flex: 1,
              height: 3,
              borderRadius: 2,
              backgroundColor: i <= progressIndex ? palette.ink : palette.line,
            }}
          />
        ))}
      </View>
    </View>
  );

  // ---------- steps ----------
  let body: React.ReactNode;
  let footer: React.ReactNode;

  if (step === "welcome") {
    body = (
      <View style={{ gap: 28 }}>
        {hero ? (
          <Animated.View
            entering={FadeInDown.duration(420)}
            style={{
              borderRadius: 26,
              backgroundColor: palette.card,
              borderWidth: 1,
              borderColor: palette.line,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                gap: 14,
                padding: 16,
                alignItems: "center",
              }}
            >
              <View
                style={{
                  width: 78,
                  height: 98,
                  borderRadius: 20,
                  backgroundColor: palette.photo,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Image
                  source={hero.p.image}
                  resizeMode="contain"
                  style={{ width: 68, height: 88 }}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText style={{ fontSize: 12, color: palette.muted }}>
                  {hero.p.brand[language]}
                </AppText>
                <AppText
                  weight="semibold"
                  numberOfLines={2}
                  style={{ fontSize: 15, lineHeight: 20 }}
                >
                  {hero.p.name[language]}
                </AppText>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "baseline",
                    gap: 6,
                    marginTop: 4,
                  }}
                >
                  <AppText display
                    style={{
                      fontFamily: scoreFamily("heavy"),
                      fontSize: 36,
                      lineHeight: 40,
                      color: palette.amberInk,
                      letterSpacing: -1.6,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {Math.round(hero.p.score ?? 0)}
                  </AppText>
                  <AppText style={{ fontSize: 13, color: palette.muted }}>
                    /100 · {en ? "moderate" : "মাঝারি"}
                  </AppText>
                </View>
              </View>
            </View>
            <View
              style={{
                borderTopWidth: 3,
                borderTopColor: palette.ink,
                marginHorizontal: 16,
              }}
            />
            <View
              style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}
            >
              {hero.sugar !== null ? (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <AppText style={{ fontSize: 14 }}>
                    {en ? "Sugar per 100 ml" : "প্রতি ১০০ মিলি চিনি"}
                  </AppText>
                  <AppText
                    weight="semibold"
                    style={{
                      fontSize: 14,
                      color: palette.clay,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {hero.sugar} g · {en ? "high" : "বেশি"}
                  </AppText>
                </View>
              ) : null}
              {hero.better ? (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <AppText
                    style={{ fontSize: 14, flexShrink: 1 }}
                    numberOfLines={1}
                  >
                    {en ? "Better pick: " : "ভালো বিকল্প: "}
                    {hero.better.name[language]}
                  </AppText>
                  <AppText
                    style={{
                      fontFamily: scoreFamily("bold"),
                      fontSize: 15,
                      color: palette.green,
                      letterSpacing: -0.4,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {Math.round(hero.better.score ?? 0)}
                  </AppText>
                </View>
              ) : null}
            </View>
          </Animated.View>
        ) : null}

        <Animated.View
          entering={FadeIn.delay(150).duration(400)}
          style={{ gap: 10 }}
        >
          <AppText display weight="semibold" style={{ fontSize: 30, lineHeight: 38 }}>
            {en
              ? "Know what's in the pack before you buy it"
              : "কেনার আগেই জানুন প্যাকেটে কী আছে"}
          </AppText>
          <AppText
            style={{ fontSize: 15, lineHeight: 23, color: palette.muted }}
          >
            {en
              ? `Scan a barcode to see a 0 to 100 score, the additives and a better option. Ask Nouri anything about ${products.length} products sold in Bangladesh.`
              : `বারকোড স্ক্যান করে দেখুন ০ থেকে ১০০ স্কোর, অ্যাডিটিভ আর ভালো বিকল্প। বাংলাদেশে বিক্রি হওয়া ${products.length}টি পণ্য নিয়ে নৌরিকে প্রশ্ন করুন।`}
          </AppText>
        </Animated.View>
      </View>
    );
    footer = (
      <View style={{ gap: 4 }}>
        <PrimaryButton
          title={en ? "Get started" : "শুরু করুন"}
          onPress={() => setStep("shopping")}
          style={{ minHeight: 52 }}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAuthMode("signin");
            setStep("account");
          }}
          style={{
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppText
            weight="medium"
            style={{ fontSize: 14, color: palette.green }}
          >
            {en ? "I already have an account" : "আমার অ্যাকাউন্ট আছে"}
          </AppText>
        </Pressable>
      </View>
    );
  } else if (step === "shopping") {
    body = (
      <View style={{ gap: 20 }}>
        <Title
          title={en ? "How do you shop?" : "আপনি কীভাবে কেনাকাটা করেন?"}
          body={
            en
              ? "NutriScan filters the shelf and flags products to match. You can change this any time in Profile."
              : "এই অনুযায়ী NutriScan পণ্য বাছাই ও সতর্ক করবে। প্রোফাইল থেকে যেকোনো সময় বদলাতে পারবেন।"
          }
        />
        <View style={{ gap: 10 }}>
          <SwitchRow
            icon="baby-face-outline"
            title={en ? "I buy for children" : "আমি শিশুদের জন্য কিনি"}
            body={
              en
                ? "Hide products marked not suitable for children"
                : "শিশুদের জন্য অনুপযুক্ত পণ্য লুকান"
            }
            value={childSafeMode}
            onChange={setChildSafeMode}
          />
          <SwitchRow
            icon="check-decagram-outline"
            title={en ? "Halal products only" : "শুধু হালাল পণ্য"}
            body={
              en
                ? "Show only products with a recorded halal mark"
                : "শুধু হালাল চিহ্নযুক্ত পণ্য দেখান"
            }
            value={halalMode}
            onChange={setHalalMode}
          />
        </View>
        <Label>
          {en
            ? "What do you want to eat less or more of?"
            : "কী কম বা বেশি খেতে চান?"}
        </Label>
        <ChipSelect
          options={GOALS}
          selected={goals}
          language={language}
          onToggle={(v) => {
            tick();
            setHealthProfile({ nutritionGoals: toggle(goals, v) });
          }}
        />
      </View>
    );
    footer = (
      <PrimaryButton
        title={en ? "Continue" : "এগিয়ে যান"}
        onPress={() => setStep("health")}
        style={{ minHeight: 52 }}
      />
    );
  } else if (step === "health") {
    body = (
      <View style={{ gap: 20 }}>
        <Title
          title={
            en
              ? "Anything Nouri should watch for?"
              : "নৌরি কোন বিষয়ে খেয়াল রাখবে?"
          }
          body={
            en
              ? "Product pages and Nouri will warn you when a pack does not suit you. Optional."
              : "কোনো প্যাকেট আপনার জন্য উপযুক্ত না হলে পণ্যের পাতা ও নৌরি সতর্ক করবে। ঐচ্ছিক।"
          }
        />
        <Label>{en ? "Health conditions" : "স্বাস্থ্যগত অবস্থা"}</Label>
        <ChipSelect
          options={CONDITIONS}
          selected={conditions}
          language={language}
          onToggle={(v) => {
            tick();
            setHealthProfile({ healthConditions: toggle(conditions, v) });
          }}
        />
        <Label>{en ? "Food allergies" : "খাবারে অ্যালার্জি"}</Label>
        <ChipSelect
          options={ALLERGIES}
          selected={allergies}
          language={language}
          onToggle={(v) => {
            tick();
            setHealthProfile({ foodAllergies: toggle(allergies, v) });
          }}
        />
        <View
          style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}
        >
          <MaterialCommunityIcons
            name="lock-outline"
            size={16}
            color={palette.muted}
            style={{ marginTop: 2 }}
          />
          <AppText
            style={{
              flex: 1,
              fontSize: 13,
              lineHeight: 19,
              color: palette.muted,
            }}
          >
            {en
              ? "Saved on this phone, and to your account if you sign in. Never shown to anyone else. Skin, hair and oral care options are in Profile."
              : "এই ফোনে এবং সাইন ইন করলে আপনার অ্যাকাউন্টে সংরক্ষিত থাকে। অন্য কেউ দেখে না। ত্বক, চুল ও দাঁতের যত্নের অপশন প্রোফাইলে আছে।"}
          </AppText>
        </View>
      </View>
    );
    footer = (
      <PrimaryButton
        title={en ? "Continue" : "এগিয়ে যান"}
        onPress={() => setStep(auth.session ? "ready" : "account")}
        style={{ minHeight: 52 }}
      />
    );
  } else if (step === "account") {
    const reg = authMode === "register";
    body = (
      <View style={{ gap: 18 }}>
        <Title
          title={
            reg
              ? en
                ? "Save your profile"
                : "প্রোফাইল সংরক্ষণ করুন"
              : en
                ? "Sign in"
                : "সাইন ইন"
          }
          body={
            reg
              ? en
                ? "An account keeps your profile, scans and Nouri chats on every device. Nouri needs one."
                : "অ্যাকাউন্ট থাকলে প্রোফাইল, স্ক্যান ও নৌরির কথোপকথন সব ডিভাইসে থাকে। নৌরির জন্য অ্যাকাউন্ট লাগে।"
              : en
                ? "Welcome back. Your profile and chats will load after you sign in."
                : "আবার স্বাগতম। সাইন ইন করলে প্রোফাইল ও কথোপকথন চলে আসবে।"
          }
        />
        <View style={{ gap: 10 }}>
          {reg ? (
            <TextInput
              value={name}
              onChangeText={(v) => (setName(v), setError(null))}
              placeholder={en ? "Your name" : "আপনার নাম"}
              placeholderTextColor={palette.muted}
              autoComplete="name"
              accessibilityLabel={en ? "Name" : "নাম"}
              style={input}
            />
          ) : null}
          <TextInput
            value={email}
            onChangeText={(v) => (setEmail(v), setError(null))}
            placeholder={en ? "Email" : "ইমেইল"}
            placeholderTextColor={palette.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            accessibilityLabel={en ? "Email" : "ইমেইল"}
            style={input}
          />
          <View style={{ justifyContent: "center" }}>
            <TextInput
              value={password}
              onChangeText={(v) => (setPassword(v), setError(null))}
              placeholder={
                reg
                  ? en
                    ? "Password, 6 characters or more"
                    : "পাসওয়ার্ড, অন্তত ৬ অক্ষর"
                  : en
                    ? "Password"
                    : "পাসওয়ার্ড"
              }
              placeholderTextColor={palette.muted}
              secureTextEntry={!showPassword}
              autoComplete={reg ? "new-password" : "current-password"}
              accessibilityLabel={en ? "Password" : "পাসওয়ার্ড"}
              onSubmitEditing={() => void submit()}
              style={[input, { paddingRight: 48 }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                showPassword
                  ? en
                    ? "Hide password"
                    : "পাসওয়ার্ড লুকান"
                  : en
                    ? "Show password"
                    : "পাসওয়ার্ড দেখান"
              }
              onPress={() => setShowPassword((s) => !s)}
              style={{
                position: "absolute",
                right: 4,
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MaterialCommunityIcons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={20}
                color={palette.muted}
              />
            </Pressable>
          </View>
        </View>
        {notice ? (
          <AppText
            style={{ color: palette.green, fontSize: 13, lineHeight: 19 }}
          >
            {notice}
          </AppText>
        ) : null}
        {error ? (
          <View
            accessibilityLiveRegion="polite"
            style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}
          >
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={16}
              color={palette.clay}
              style={{ marginTop: 2 }}
            />
            <AppText
              style={{
                flex: 1,
                color: palette.clay,
                fontSize: 13,
                lineHeight: 19,
              }}
            >
              {error}
            </AppText>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAuthMode(reg ? "signin" : "register");
            setError(null);
            setNotice(null);
          }}
          style={{
            alignSelf: "flex-start",
            minHeight: 36,
            justifyContent: "center",
          }}
        >
          <AppText style={{ fontSize: 14, color: palette.muted }}>
            {reg
              ? en
                ? "Have an account? "
                : "অ্যাকাউন্ট আছে? "
              : en
                ? "New here? "
                : "নতুন? "}
            <AppText
              weight="semibold"
              style={{ fontSize: 14, color: palette.green }}
            >
              {reg
                ? en
                  ? "Sign in"
                  : "সাইন ইন"
                : en
                  ? "Create an account"
                  : "অ্যাকাউন্ট খুলুন"}
            </AppText>
          </AppText>
        </Pressable>
      </View>
    );
    footer = (
      <View style={{ gap: 4 }}>
        <PrimaryButton
          title={
            busy
              ? en
                ? "One moment..."
                : "একটু অপেক্ষা..."
              : reg
                ? en
                  ? "Create account"
                  : "অ্যাকাউন্ট খুলুন"
                : en
                  ? "Sign in"
                  : "সাইন ইন"
          }
          disabled={busy}
          onPress={() => void submit()}
          style={{ minHeight: 52 }}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => setStep("ready")}
          style={{
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppText
            weight="medium"
            style={{ fontSize: 14, color: palette.muted }}
          >
            {en ? "Not now, look around first" : "এখন না, আগে ঘুরে দেখি"}
          </AppText>
        </Pressable>
      </View>
    );
  } else {
    const picked = [
      ...(childSafeMode
        ? [en ? "Child Safe Mode on" : "শিশু-নিরাপদ মোড চালু"]
        : []),
      ...(halalMode ? [en ? "Halal products only" : "শুধু হালাল পণ্য"] : []),
      ...GOALS.filter((g) => goals.includes(g.value)).map((g) => tr(g.label)),
      ...CONDITIONS.filter((c) => conditions.includes(c.value)).map((c) =>
        tr(c.label),
      ),
      ...ALLERGIES.filter((a) => allergies.includes(a.value)).map((a) =>
        en
          ? `Allergy: ${a.label.en.toLowerCase()}`
          : `অ্যালার্জি: ${a.label.bn}`,
      ),
    ];
    body = (
      <View style={{ gap: 24 }}>
        <Title
          title={en ? "You're set" : "সব তৈরি"}
          body={
            picked.length
              ? en
                ? "Scores stay the same for everyone. What changes is what NutriScan warns you about:"
                : "স্কোর সবার জন্য একই। বদলাবে শুধু কোন বিষয়ে NutriScan আপনাকে সতর্ক করবে:"
              : en
                ? "You can add goals, health conditions and allergies later in Profile."
                : "লক্ষ্য, স্বাস্থ্যগত অবস্থা ও অ্যালার্জি পরে প্রোফাইলে যোগ করতে পারবেন।"
          }
        />
        {picked.length ? (
          <View style={{ gap: 0 }}>
            {picked.map((p, i) => (
              <Animated.View
                key={p}
                entering={FadeInDown.delay(60 * i).duration(260)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: palette.line,
                }}
              >
                <MaterialCommunityIcons
                  name="check"
                  size={18}
                  color={palette.green}
                />
                <AppText style={{ fontSize: 15 }}>{p}</AppText>
              </Animated.View>
            ))}
          </View>
        ) : null}
        {!signedIn && !auth.session ? (
          <AppText
            style={{ fontSize: 13, lineHeight: 19, color: palette.muted }}
          >
            {en
              ? "Nouri, the chat assistant, needs an account. You can sign in from Profile."
              : "চ্যাট সহকারী নৌরির জন্য অ্যাকাউন্ট লাগে। প্রোফাইল থেকে সাইন ইন করতে পারবেন।"}
          </AppText>
        ) : null}
      </View>
    );
    footer = (
      <View style={{ gap: 8 }}>
        <PrimaryButton
          icon="barcode-scan"
          title={en ? "Scan your first pack" : "প্রথম প্যাকেট স্ক্যান করুন"}
          onPress={() => finish("/scan")}
          style={{ minHeight: 52 }}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => finish()}
          style={{
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppText
            weight="medium"
            style={{ fontSize: 14, color: palette.green }}
          >
            {en ? "Browse the products" : "পণ্যগুলো দেখুন"}
          </AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={{ flex: 1, backgroundColor: palette.paper }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <View
          style={{ flex: 1, width: "100%", maxWidth: 520, alignSelf: "center" }}
        >
          {progressIndex >= 0 ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
              {TopBar}
            </View>
          ) : null}
          {step === "welcome" ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 20,
                paddingTop: 12,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Image
                  source={nutriScanMark}
                  style={{ width: 28, height: 28, borderRadius: 7 }}
                />
                <AppText weight="semibold" style={{ fontSize: 17 }}>
                  NutriScan
                </AppText>
              </View>
              {LanguageSwitch}
            </View>
          ) : null}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              padding: 20,
              paddingTop: progressIndex >= 0 ? 24 : step === "ready" ? 48 : 16,
              justifyContent: step === "welcome" ? "center" : "flex-start",
            }}
          >
            <Animated.View key={step} entering={FadeInDown.duration(280)}>
              {body}
            </Animated.View>
          </ScrollView>
          <View
            style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 }}
          >
            {footer}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  AppText,
  ChipSelect,
  PageHeader,
  PrimaryButton,
  Screen,
  SectionHeading,
  TabSwitcher,
  fontFamily,
  usePalette,
} from "@/components/nutriscan-ui";
import type { Language, Localized } from "@/lib/nutriscan-data";
import { t } from "@/lib/nutriscan-data";
import { useNutriScan, type HealthProfile } from "@/lib/nutriscan-state";

type Option = { value: string; label: Localized };
const o = (value: string, en: string, bn: string): Option => ({ value, label: { en, bn } });

const GENDER_OPTIONS: Option[] = [
  o("male", "Male", "পুরুষ"),
  o("female", "Female", "নারী"),
  o("prefer-not-to-say", "Prefer not to say", "উল্লেখ করতে চাই না"),
];

const CONDITION_OPTIONS: Option[] = [
  o("diabetes", "Diabetes", "ডায়াবেটিস"),
  o("high-blood-pressure", "High blood pressure", "উচ্চ রক্তচাপ"),
  o("heart-disease", "Heart disease", "হৃদরোগ"),
  o("thyroid", "Thyroid condition", "থাইরয়েড সমস্যা"),
  o("high-cholesterol", "High cholesterol", "উচ্চ কোলেস্টেরল"),
  o("asthma", "Asthma", "হাঁপানি"),
  o("kidney-disease", "Kidney disease", "কিডনি রোগ"),
  o("liver-condition", "Liver condition", "লিভারের সমস্যা"),
  o("obesity", "Obesity", "স্থূলতা"),
  o("none", "None", "কোনোটিই নয়"),
];

const DIETARY_OPTIONS: Option[] = [
  o("vegetarian", "Vegetarian", "নিরামিষভোজী"),
  o("vegan", "Vegan", "ভেগান"),
  o("gluten-free", "Gluten-free", "গ্লুটেন-মুক্ত"),
  o("dairy-free", "Dairy-free", "দুগ্ধ-মুক্ত"),
  o("halal", "Halal", "হালাল"),
  o("kosher", "Kosher", "কোশার"),
  o("low-carb", "Low-carb", "লো-কার্ব"),
  o("keto", "Keto", "কিটো"),
];

const ALLERGY_OPTIONS: Option[] = [
  o("peanuts", "Peanuts", "চিনাবাদাম"),
  o("tree-nuts", "Tree nuts", "গাছের বাদাম"),
  o("shellfish", "Shellfish", "শেলফিশ"),
  o("fish", "Fish", "মাছ"),
  o("wheat-gluten", "Wheat or gluten", "গম/গ্লুটেন"),
  o("eggs", "Eggs", "ডিম"),
  o("milk-dairy", "Milk or dairy", "দুধ/দুগ্ধজাত"),
  o("soy", "Soy", "সয়া"),
  o("none", "None", "কোনোটিই নয়"),
];

const INTOLERANCE_OPTIONS: Option[] = [
  o("lactose", "Lactose", "ল্যাকটোজ"),
  o("gluten", "Gluten", "গ্লুটেন"),
  o("fructose", "Fructose", "ফ্রুক্টোজ"),
  o("histamine", "Histamine", "হিস্টামিন"),
  o("none", "None", "কোনোটিই নয়"),
];

// Personal care profile
const SKIN_TYPE_OPTIONS: Option[] = [
  o("normal", "Normal", "স্বাভাবিক"),
  o("oily", "Oily", "তৈলাক্ত"),
  o("dry", "Dry", "শুষ্ক"),
  o("combination", "Combination", "মিশ্র"),
  o("sensitive", "Sensitive", "সংবেদনশীল"),
];

const SKIN_CONCERN_OPTIONS: Option[] = [
  o("acne-prone", "Acne-prone", "ব্রণপ্রবণ"),
  o("eczema-dermatitis", "Eczema / Dermatitis", "একজিমা / ডার্মাটাইটিস"),
  o("rosacea", "Rosacea", "রোসেশিয়া"),
  o("psoriasis", "Psoriasis", "সোরিয়াসিস"),
  o("dark-spots", "Dark spots", "কালো দাগ"),
  o("fungal-acne", "Fungal acne", "ছত্রাকজনিত ব্রণ"),
  o("none", "None", "কোনোটিই নয়"),
];

const ORAL_OPTIONS: Option[] = [
  o("tooth-sensitivity", "Tooth sensitivity", "দাঁতের সংবেদনশীলতা"),
  o("bleeding-gums", "Bleeding / sensitive gums", "মাড়ি থেকে রক্ত / সংবেদনশীল মাড়ি"),
  o("cavity-prone", "Cavity-prone", "ক্যাভিটি-প্রবণ"),
  o("enamel-erosion", "Enamel erosion", "এনামেল ক্ষয়"),
  o("dry-mouth", "Dry mouth", "মুখ শুকানো"),
  o("bad-breath", "Bad breath", "মুখে দুর্গন্ধ"),
  o("braces-aligners", "Braces / aligners", "ব্রেস / অ্যালাইনার"),
  o("none", "None", "কোনোটিই নয়"),
];

const HAIR_OPTIONS: Option[] = [
  o("oily-scalp", "Oily scalp", "তৈলাক্ত মাথার ত্বক"),
  o("dry-flaky-scalp", "Dry / flaky scalp", "শুষ্ক / খুশকিযুক্ত ত্বক"),
  o("dandruff", "Dandruff", "খুশকি"),
  o("hair-fall", "Hair fall / thinning", "চুল পড়া / পাতলা হওয়া"),
  o("color-treated", "Colour-treated / damaged", "রং করা / ক্ষতিগ্রস্ত"),
  o("normal", "Normal", "স্বাভাবিক"),
  o("none", "None", "কোনোটিই নয়"),
];

const CARE_SENSITIVITY_OPTIONS: Option[] = [
  o("fragrance", "Fragrance / Parfum", "সুগন্ধি / পারফিউম"),
  o("sulfates", "Sulfates (SLS / SLES)", "সালফেট (SLS / SLES)"),
  o("parabens", "Parabens", "প্যারাবেন"),
  o("drying-alcohols", "Drying alcohols", "শুষ্ককারী অ্যালকোহল"),
  o("essential-oils", "Essential oils", "এসেনশিয়াল অয়েল"),
  o("fluoride", "Fluoride", "ফ্লোরাইড"),
  o("lanolin", "Lanolin", "ল্যানোলিন"),
  o("none", "None", "কোনোটিই নয়"),
];

const CARE_PREFERENCE_OPTIONS: Option[] = [
  o("halal-certified", "Halal certified", "হালাল সনদপ্রাপ্ত"),
  o("cruelty-free", "Cruelty-free", "প্রাণীর ওপর পরীক্ষাহীন"),
  o("vegan", "Vegan", "ভেগান"),
  o("fragrance-free", "Fragrance-free", "সুগন্ধিমুক্ত"),
  o("non-comedogenic", "Non-comedogenic", "নন-কমেডোজেনিক"),
  o("soap-free", "Soap-free", "সাবানমুক্ত"),
  o("herbal-natural", "Herbal / natural", "ভেষজ / প্রাকৃতিক"),
  o("none", "None", "কোনোটিই নয়"),
];

function toggleWithNone(current: string[], value: string): string[] {
  if (value === "none") return current.includes("none") ? [] : ["none"];
  const withoutNone = current.filter((item) => item !== "none");
  return withoutNone.includes(value) ? withoutNone.filter((item) => item !== value) : [...withoutNone, value];
}

/** One profile question: options, plus a field to add something the list does not have. */
function ChipField({
  title,
  options,
  selected,
  onChange,
  placeholder,
  language,
  single = false,
  allowCustom = true,
}: {
  title: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  language: Language;
  single?: boolean;
  allowCustom?: boolean;
}) {
  const palette = usePalette();
  const known = new Set(options.map((opt) => opt.value));
  const [custom, setCustom] = useState<string[]>(() => selected.filter((v) => !known.has(v)));
  const [draft, setDraft] = useState("");
  const hasNone = known.has("none");
  const merged = [...options, ...custom.map((v) => ({ value: v, label: { en: v, bn: v } }))];

  const toggle = (value: string) => {
    if (single) onChange(selected.includes(value) ? [] : [value]);
    else onChange(hasNone ? toggleWithNone(selected, value) : selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };

  const add = () => {
    const clean = draft.trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    const match = options.find(
      (opt) => opt.value === lower || opt.label.en.toLowerCase() === lower || opt.label.bn === clean,
    );
    const value = match?.value ?? custom.find((c) => c.toLowerCase() === lower) ?? clean;
    if (!match && !custom.includes(value)) setCustom((c) => [...c, value]);
    if (!selected.includes(value)) onChange([...selected.filter((v) => v !== "none"), value]);
    setDraft("");
  };

  return (
    <View style={{ gap: 10 }}>
      <AppText weight="semibold" style={{ fontSize: 15 }}>
        {title}
      </AppText>
      <ChipSelect options={merged} selected={selected} onToggle={toggle} language={language} />
      {allowCustom && placeholder ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: palette.line,
            backgroundColor: palette.card,
            paddingLeft: 12,
            paddingRight: 4,
          }}
        >
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={add}
            returnKeyType="done"
            placeholder={placeholder}
            placeholderTextColor={palette.muted}
            style={{
              flex: 1,
              minHeight: 44,
              fontSize: 14,
              color: palette.ink,
              fontFamily: fontFamily(language, "regular"),
            }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={language === "en" ? `Add to ${title}` : `${title}-এ যোগ করুন`}
            onPress={add}
            disabled={!draft.trim()}
            style={({ pressed }) => ({
              minHeight: 36,
              paddingHorizontal: 10,
              borderRadius: 6,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              opacity: !draft.trim() ? 0.4 : pressed ? 0.7 : 1,
            })}
          >
            <MaterialCommunityIcons name="plus" size={16} color={palette.green} />
            <AppText weight="semibold" style={{ fontSize: 13, color: palette.green }}>
              {language === "en" ? "Add" : "যোগ"}
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export default function HealthProfileScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { language, profile, demoAccount, updateProfile, healthProfile, setHealthProfile } = useNutriScan();
  const en = language === "en";

  const [tab, setTab] = useState<"food" | "care">("food");
  const [draft, setDraft] = useState<HealthProfile>(() => ({
    ...healthProfile,
    gender: healthProfile.gender || "prefer-not-to-say",
    country: healthProfile.country || "Bangladesh",
    skinType: healthProfile.skinType ?? "",
    skinConcerns: healthProfile.skinConcerns ?? [],
    oralConcerns: healthProfile.oralConcerns ?? [],
    hairConcerns: healthProfile.hairConcerns ?? [],
    careSensitivities: healthProfile.careSensitivities ?? [],
    carePreferences: healthProfile.carePreferences ?? [],
  }));
  const [displayName, setDisplayName] = useState(profile.displayName || demoAccount.name);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof HealthProfile>(key: K, value: HealthProfile[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setSaved(false);
  };

  const inputStyle = {
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    borderRadius: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    fontSize: 14,
    color: palette.ink,
    fontFamily: fontFamily(language, "regular"),
  };

  const handleSave = () => {
    updateProfile({ displayName: displayName.trim() });
    setHealthProfile({ ...draft, age: draft.age.trim(), country: draft.country.trim() || "Bangladesh" });
    setSaved(true);
  };

  const label = (text: string) => (
    <AppText weight="medium" style={{ fontSize: 13, color: palette.muted }}>
      {text}
    </AppText>
  );

  return (
    <Screen contentStyle={{ gap: 20 }}>
      <PageHeader title={t(language, "healthProfile")} back={() => router.back()} />

      <TabSwitcher
        tabs={[
          { key: "food", label: en ? "Food and health" : "খাদ্য ও স্বাস্থ্য" },
          { key: "care", label: en ? "Personal care" : "ব্যক্তিগত পরিচর্যা" },
        ]}
        activeKey={tab}
        onSelect={(k) => setTab(k as "food" | "care")}
      />

      {tab === "food" ? (
        <>
          <View style={{ gap: 14 }}>
            <SectionHeading title={en ? "About you" : "আপনার তথ্য"} />
            <View style={{ gap: 6 }}>
              {label(t(language, "displayName"))}
              <TextInput
                value={displayName}
                onChangeText={(v) => {
                  setDisplayName(v);
                  setSaved(false);
                }}
                placeholder={t(language, "displayNamePlaceholder")}
                placeholderTextColor={palette.muted}
                style={inputStyle}
              />
            </View>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ gap: 6, width: 96 }}>
                {label(en ? "Age" : "বয়স")}
                <TextInput
                  value={draft.age}
                  onChangeText={(v) => set("age", v.replace(/[^0-9]/g, ""))}
                  keyboardType="number-pad"
                  placeholder="24"
                  placeholderTextColor={palette.muted}
                  style={inputStyle}
                />
              </View>
              <View style={{ gap: 6, flex: 1 }}>
                {label(en ? "Country" : "দেশ")}
                <TextInput
                  value={draft.country}
                  onChangeText={(v) => set("country", v)}
                  placeholder="Bangladesh"
                  placeholderTextColor={palette.muted}
                  style={inputStyle}
                />
              </View>
            </View>
            <View style={{ gap: 6 }}>
              {label(en ? "Gender" : "লিঙ্গ")}
              <ChipSelect
                options={GENDER_OPTIONS}
                selected={[draft.gender]}
                onToggle={(v) => set("gender", v)}
                language={language}
              />
            </View>
          </View>

          <View style={{ gap: 20 }}>
            <SectionHeading title={en ? "Health and diet" : "স্বাস্থ্য ও খাদ্যাভ্যাস"} />
            <ChipField
              title={en ? "Health conditions" : "স্বাস্থ্য অবস্থা"}
              options={CONDITION_OPTIONS}
              selected={draft.healthConditions}
              onChange={(v) => set("healthConditions", v)}
              placeholder={en ? "Add another condition manually..." : "নিজে অন্য কোনো অবস্থা লিখুন..."}
              language={language}
            />
            <ChipField
              title={en ? "Dietary restrictions" : "খাদ্যতালিকাগত বিধিনিষেধ"}
              options={DIETARY_OPTIONS}
              selected={draft.dietaryRestrictions}
              onChange={(v) => set("dietaryRestrictions", v)}
              placeholder={en ? "Add another restriction manually..." : "নিজে অন্য কোনো বিধিনিষেধ লিখুন..."}
              language={language}
            />
            <ChipField
              title={en ? "Food allergies" : "খাবারে অ্যালার্জি"}
              options={ALLERGY_OPTIONS}
              selected={draft.foodAllergies}
              onChange={(v) => set("foodAllergies", v)}
              placeholder={en ? "Add another allergy manually..." : "নিজে অন্য কোনো অ্যালার্জি লিখুন..."}
              language={language}
            />
            <ChipField
              title={en ? "Food intolerances" : "খাদ্য অসহিষ্ণুতা"}
              options={INTOLERANCE_OPTIONS}
              selected={draft.foodIntolerances}
              onChange={(v) => set("foodIntolerances", v)}
              placeholder={en ? "Add another intolerance manually..." : "নিজে অন্য কোনো অসহিষ্ণুতা লিখুন..."}
              language={language}
            />
          </View>
        </>
      ) : (
        <>
          <View style={{ gap: 20 }}>
            <SectionHeading title={en ? "Skin type and conditions" : "ত্বকের ধরন ও অবস্থা"} />
            <ChipField
              title={en ? "Skin type" : "ত্বকের ধরন"}
              options={SKIN_TYPE_OPTIONS}
              selected={draft.skinType ? [draft.skinType] : []}
              onChange={(v) => set("skinType", v[0] ?? "")}
              language={language}
              single
              allowCustom={false}
            />
            <ChipField
              title={en ? "Skin concerns" : "ত্বকের সমস্যা"}
              options={SKIN_CONCERN_OPTIONS}
              selected={draft.skinConcerns}
              onChange={(v) => set("skinConcerns", v)}
              placeholder={en ? "Add another skin condition manually..." : "নিজে অন্য কোনো ত্বকের সমস্যা লিখুন..."}
              language={language}
            />
          </View>

          <View style={{ gap: 20 }}>
            <SectionHeading title={en ? "Oral health" : "মুখ ও দাঁতের স্বাস্থ্য"} />
            <ChipField
              title={en ? "Oral concerns" : "মুখের সমস্যা"}
              options={ORAL_OPTIONS}
              selected={draft.oralConcerns}
              onChange={(v) => set("oralConcerns", v)}
              placeholder={en ? "Add another oral concern manually..." : "নিজে অন্য কোনো মুখের সমস্যা লিখুন..."}
              language={language}
            />
          </View>

          <View style={{ gap: 20 }}>
            <SectionHeading title={en ? "Hair and scalp" : "চুল ও মাথার ত্বক"} />
            <ChipField
              title={en ? "Hair and scalp concerns" : "চুল ও মাথার ত্বকের সমস্যা"}
              options={HAIR_OPTIONS}
              selected={draft.hairConcerns}
              onChange={(v) => set("hairConcerns", v)}
              placeholder={en ? "Add another scalp/hair concern manually..." : "নিজে অন্য কোনো চুল/ত্বকের সমস্যা লিখুন..."}
              language={language}
            />
          </View>

          <View style={{ gap: 20 }}>
            <SectionHeading title={en ? "Ingredients and preferences" : "উপাদান ও পছন্দ"} />
            <ChipField
              title={en ? "Ingredient sensitivities" : "উপাদানে সংবেদনশীলতা"}
              options={CARE_SENSITIVITY_OPTIONS}
              selected={draft.careSensitivities}
              onChange={(v) => set("careSensitivities", v)}
              placeholder={en ? "Add another sensitivity manually..." : "নিজে অন্য কোনো সংবেদনশীলতা লিখুন..."}
              language={language}
            />
            <ChipField
              title={en ? "Personal care preferences" : "ব্যক্তিগত পরিচর্যার পছন্দ"}
              options={CARE_PREFERENCE_OPTIONS}
              selected={draft.carePreferences}
              onChange={(v) => set("carePreferences", v)}
              placeholder={en ? "Add another preference manually..." : "নিজে অন্য কোনো পছন্দ লিখুন..."}
              language={language}
            />
          </View>
          <AppText style={{ fontSize: 13, lineHeight: 19, color: palette.muted }}>
            {en
              ? "Shampoo, soap and toothpaste pages flag ingredients that match your sensitivities. Nouri uses this profile too."
              : "শ্যাম্পু, সাবান ও টুথপেস্টের পাতায় আপনার সংবেদনশীল উপাদান চিহ্নিত হবে। নৌরিও এই প্রোফাইল ব্যবহার করে।"}
          </AppText>
        </>
      )}

      <View style={{ gap: 8 }}>
        <PrimaryButton title={saved ? (en ? "Saved" : "সংরক্ষিত") : en ? "Save profile" : "প্রোফাইল সংরক্ষণ করুন"} onPress={handleSave} />
        <AppText style={{ fontSize: 12, lineHeight: 18, color: palette.muted, textAlign: "center" }}>
          {en
            ? "Kept on this device and in your account when signed in. Not medical advice."
            : "এই ডিভাইসে এবং সাইন ইন করলে অ্যাকাউন্টে থাকে। এটি চিকিৎসা পরামর্শ নয়।"}
        </AppText>
      </View>
    </Screen>
  );
}

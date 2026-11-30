/**
 * Add a product NutriScan does not have yet: barcode check, front and back photos, the label read
 * by a vision model, the user's review of every value, a live score with its aisle ranking, then
 * review by the team. Until approved, the product is visible only to the person who sent it.
 */
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  AppText,
  PageHeader,
  PrimaryButton,
  Screen,
  SectionHeading,
  fontFamily,
  usePalette,
} from "@/components/nutriscan-ui";
import { useNutriScan } from "@/lib/nutriscan-state";
import { useAuth } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import { foodGroups } from "@/shared/catalog/build";
import { communityId } from "@/shared/catalog/community";
import type { NutrientField, ProductKind } from "@/shared/catalog/types";
import type { Language } from "@/lib/nutriscan-data";

type Photo = { uri: string; base64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" };
type L = { en: string; bn: string };

const KINDS: { kind: ProductKind; label: L }[] = [
  { kind: "food", label: { en: "Food or drink", bn: "খাবার বা পানীয়" } },
  { kind: "personal_care", label: { en: "Personal care", bn: "ব্যক্তিগত পরিচর্যা" } },
  { kind: "home_care", label: { en: "Household", bn: "গৃহস্থালি" } },
];

const AISLE_LABEL: Record<string, L> = {
  Bun: { en: "Bread and buns", bn: "রুটি ও বান" },
  Cake: { en: "Cake", bn: "কেক" },
  Chanachur: { en: "Chanachur", bn: "চানাচুর" },
  Chips: { en: "Chips", bn: "চিপস" },
  "Chocolate-Biscuit": { en: "Chocolate biscuits", bn: "চকলেট বিস্কুট" },
  "Classic-Buicuit": { en: "Biscuits", bn: "বিস্কুট" },
  "Cold-Drink": { en: "Soft drinks", bn: "কোমল পানীয়" },
  Dairy: { en: "Milk", bn: "দুধ" },
  "Energy-Drink": { en: "Energy drinks", bn: "এনার্জি ড্রিংক" },
  Juice: { en: "Juice", bn: "জুস" },
  Noodles: { en: "Noodles", bn: "নুডলস" },
  "Salted Biscuit": { en: "Salted biscuits", bn: "সল্টেড বিস্কুট" },
  Soup: { en: "Soup", bn: "স্যুপ" },
  "Other-Drink": { en: "Other drink", bn: "অন্য পানীয়" },
  "Other-Food": { en: "Other food", bn: "অন্য খাবার" },
};

const FIELDS: { field: NutrientField; ocr: string; label: L; unit: string }[] = [
  { field: "energy_kcal", ocr: "energyKcal", label: { en: "Energy", bn: "শক্তি" }, unit: "kcal" },
  { field: "total_fat_g", ocr: "totalFatG", label: { en: "Fat", bn: "চর্বি" }, unit: "g" },
  { field: "saturated_fat_g", ocr: "saturatedFatG", label: { en: "Saturated fat", bn: "স্যাচুরেটেড ফ্যাট" }, unit: "g" },
  { field: "trans_fat_g", ocr: "transFatG", label: { en: "Trans fat", bn: "ট্রান্স ফ্যাট" }, unit: "g" },
  { field: "sodium_mg", ocr: "sodiumMg", label: { en: "Sodium", bn: "সোডিয়াম" }, unit: "mg" },
  { field: "total_carbohydrate_g", ocr: "totalCarbohydrateG", label: { en: "Carbohydrate", bn: "শর্করা" }, unit: "g" },
  { field: "total_sugar_g", ocr: "totalSugarG", label: { en: "Sugars", bn: "চিনি" }, unit: "g" },
  { field: "added_sugar_g", ocr: "addedSugarG", label: { en: "Added sugar", bn: "যোগ করা চিনি" }, unit: "g" },
  { field: "fibre_g", ocr: "fibreG", label: { en: "Fibre", bn: "আঁশ" }, unit: "g" },
  { field: "protein_g", ocr: "proteinG", label: { en: "Protein", bn: "প্রোটিন" }, unit: "g" },
];

const num = (s: string | null | undefined) => {
  const n = Number(String(s ?? "").replace(/[<\s,]/g, ""));
  return Number.isFinite(n) ? n : null;
};

async function pickPhoto(): Promise<Photo | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.5, base64: true };
  let result: ImagePicker.ImagePickerResult;
  if (Platform.OS === "web") result = await ImagePicker.launchImageLibraryAsync(opts);
  else {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    result = perm.granted ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  }
  const a = result.canceled ? null : result.assets[0];
  if (!a?.base64) return null;
  const mimeType = a.mimeType === "image/png" ? "image/png" : a.mimeType === "image/webp" ? "image/webp" : "image/jpeg";
  return { uri: a.uri, base64: a.base64, mimeType };
}

export default function ContributeScreen() {
  const params = useLocalSearchParams<{ barcode?: string }>();
  const { language } = useNutriScan();
  const en = language === "en";
  const tr = (l: L) => l[language];
  const router = useRouter();
  const auth = useAuth();
  const palette = usePalette();
  const utils = trpc.useUtils();

  const [barcode, setBarcode] = useState(typeof params.barcode === "string" ? params.barcode : "");
  const [front, setFront] = useState<Photo>();
  const [back, setBack] = useState<Photo>();
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [kind, setKind] = useState<ProductKind>("food");
  const [group, setGroup] = useState("Other-Food");
  const [netQuantity, setNetQuantity] = useState("");
  const [values, setValues] = useState<Partial<Record<NutrientField, string>>>({});
  const [ingredients, setIngredients] = useState("");
  const [uncertain, setUncertain] = useState<string[]>([]);
  const [reading, setReading] = useState<"idle" | "reading" | "done" | "failed">("idle");
  const [readNote, setReadNote] = useState("");
  const [fromOcr, setFromOcr] = useState(false);
  const [error, setError] = useState("");
  const [sentId, setSentId] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (typeof params.barcode === "string") setBarcode(params.barcode);
  }, [params.barcode]);

  const code = barcode.replace(/\D/g, "");
  const validCode = code.length >= 8 && code.length <= 14;
  const check = trpc.community.checkBarcode.useQuery({ code }, { enabled: validCode, staleTime: 30_000 });
  const blocked = validCode && check.data && check.data.state !== "new";

  const readLabel = trpc.nouri.readLabel.useMutation();
  const submit = trpc.community.submitContribution.useMutation();
  const mine = trpc.community.myContributions.useQuery(undefined, { enabled: Boolean(auth.session) });

  const groups = useMemo(() => foodGroups(), []);
  const drink = groups.find((g) => g.group === group)?.drink ?? false;
  const per = drink ? (en ? "per 100 ml" : "প্রতি ১০০ মি.লি.") : en ? "per 100 g" : "প্রতি ১০০ গ্রাম";

  // Live score, a moment after the user stops typing.
  const draft = useMemo(
    () => ({
      name: name.trim() || "New product",
      brand: brand.trim() || null,
      product: {
        kind,
        group,
        ingredients,
        netQuantity: netQuantity || null,
        values: Object.fromEntries(Object.entries(values).filter(([, v]) => v && v.trim() !== "")),
      },
    }),
    [name, brand, kind, group, ingredients, netQuantity, values],
  );
  const [previewInput, setPreviewInput] = useState(draft);
  useEffect(() => {
    const id = setTimeout(() => setPreviewInput(draft), 500);
    return () => clearTimeout(id);
  }, [draft]);
  const filled = Object.keys(previewInput.product.values).length;
  const preview = trpc.community.preview.useQuery(previewInput, {
    enabled: kind === "food" && filled >= 3,
    placeholderData: (prev) => prev,
  });

  const applyReading = (label: NonNullable<Awaited<ReturnType<typeof readLabel.mutateAsync>>>) => {
    const raw = label as unknown as Record<string, string | null>;
    const next: Partial<Record<NutrientField, string>> = {};
    for (const f of FIELDS) if (raw[f.ocr]) next[f.field] = String(raw[f.ocr]);
    if (!next.energy_kcal && label.energyKj && num(label.energyKj) !== null) next.energy_kcal = String(Math.round(num(label.energyKj)! / 4.184));
    if (!next.sodium_mg && label.saltG && num(label.saltG) !== null) next.sodium_mg = String(Math.round(num(label.saltG)! * 400));
    let note = "";
    // A per-serving panel converts to per 100 when the serving size is printed in g or ml.
    if (label.basis === "per_serving") {
      const size = num(/(\d+(?:\.\d+)?)\s*(g|ml)/i.exec(label.servingSize ?? "")?.[1]);
      if (size) {
        for (const k of Object.keys(next) as NutrientField[]) {
          const v = num(next[k]);
          if (v !== null) next[k] = String(Math.round((v * 100) / size * 10) / 10);
        }
        note = en ? `The label is per ${label.servingSize} serving, so values were converted to per 100.` : `লেবেলে প্রতি ${label.servingSize} পরিবেশনের মান ছিল, তাই প্রতি ১০০-তে রূপান্তর করা হয়েছে।`;
      } else note = en ? "The label shows values per serving. Change them to per 100 before sending." : "লেবেলে প্রতি পরিবেশনের মান আছে। পাঠানোর আগে প্রতি ১০০-তে বদলে নিন।";
    }
    setValues((v) => ({ ...v, ...next }));
    if (label.ingredients) setIngredients(label.ingredients);
    if (label.productName && !name) setName(label.productName);
    if (label.brand && !brand) setBrand(label.brand);
    if (label.basis === "per_100ml" && !drink) setGroup("Other-Drink");
    setUncertain(FIELDS.filter((f) => label.uncertainFields.includes(f.ocr)).map((f) => f.field));
    setFromOcr(true);
    const count = Object.keys(next).length;
    setReadNote(
      `${en ? `Filled ${count} values from the photo. Check each one against the pack.` : `ছবি থেকে ${count}টি মান বসানো হয়েছে। প্যাকেটের সাথে প্রতিটি মিলিয়ে নিন।`}${note ? ` ${note}` : ""}`,
    );
  };

  const read = async (photo: Photo) => {
    if (!auth.session || kind !== "food") return;
    setReading("reading");
    setReadNote("");
    try {
      const label = await readLabel.mutateAsync({ base64: photo.base64, mediaType: photo.mimeType });
      if (!label?.readable) {
        setReading("failed");
        setReadNote(en ? "Couldn't find a readable nutrition table. Retake the back photo straight on, or type the values." : "পড়ার মতো পুষ্টি তালিকা পাওয়া যায়নি। পেছনের ছবি সোজা করে আবার তুলুন, অথবা মানগুলো লিখুন।");
        return;
      }
      applyReading(label);
      setReading("done");
    } catch (e) {
      setReading("failed");
      setReadNote(
        e instanceof Error && e.message === "ocr_limit"
          ? en ? "You've reached today's label-reading limit. Type the values instead." : "আজকের লেবেল পড়ার সীমা শেষ। মানগুলো লিখে দিন।"
          : en ? "Couldn't read the label right now. Try again or type the values." : "এখন লেবেল পড়া গেল না। আবার চেষ্টা করুন বা মানগুলো লিখুন।",
      );
    }
  };

  const addPhoto = async (side: "front" | "back") => {
    setError("");
    const photo = await pickPhoto().catch(() => null);
    if (!photo) return;
    if (photo.base64.length > 2_000_000) {
      setError(en ? "That photo is too large. Take it from a little further away." : "ছবিটি অনেক বড়। একটু দূর থেকে তুলুন।");
      return;
    }
    if (side === "front") setFront(photo);
    else {
      setBack(photo);
      void read(photo);
    }
  };

  const missing = [
    !validCode && (en ? "barcode" : "বারকোড"),
    !front && (en ? "front photo" : "সামনের ছবি"),
    !back && (en ? "back photo" : "পেছনের ছবি"),
    !name.trim() && (en ? "product name" : "পণ্যের নাম"),
    kind === "food" && filled < 3 && (en ? "at least 3 label values" : "অন্তত ৩টি লেবেলের মান"),
  ].filter(Boolean) as string[];

  const send = async () => {
    setError("");
    if (!auth.session) return router.push("/onboarding");
    if (missing.length || blocked || !front || !back) return;
    try {
      await submit.mutateAsync({
        barcode: code,
        name: name.trim(),
        brand: brand.trim() || undefined,
        fromOcr,
        product: draft.product,
        photos: [
          { side: "front", mimeType: front.mimeType, base64: front.base64 },
          { side: "back", mimeType: back.mimeType, base64: back.base64 },
        ],
      });
      await Promise.all([utils.community.myPendingProducts.invalidate(), utils.community.checkBarcode.invalidate(), mine.refetch()]);
      setSentId(communityId(code));
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(
        m === "already_in_catalog"
          ? en ? "This product is already in NutriScan." : "এই পণ্যটি আগে থেকেই NutriScan-এ আছে।"
          : m === "already_pending"
            ? en ? "This product is already waiting for review." : "এই পণ্যটি আগেই পর্যালোচনার অপেক্ষায় আছে।"
            : en ? "Couldn't send it. Check your connection and try again." : "পাঠানো যায়নি। সংযোগ দেখে আবার চেষ্টা করুন।",
      );
    }
  };

  const reset = () => {
    setSentId(null);
    setBarcode("");
    setFront(undefined);
    setBack(undefined);
    setName("");
    setBrand("");
    setValues({});
    setIngredients("");
    setNetQuantity("");
    setUncertain([]);
    setReading("idle");
    setReadNote("");
    setFromOcr(false);
  };

  const input = {
    minHeight: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    paddingHorizontal: 12,
    color: palette.ink,
    fontFamily: fontFamily(language),
    fontSize: 15,
  } as const;

  if (sentId) {
    return (
      <Screen contentStyle={{ gap: 20 }}>
        <PageHeader title={en ? "Add a product" : "পণ্য যোগ করুন"} back={() => router.back()} />
        <View style={{ gap: 10, paddingTop: 24 }}>
          <MaterialCommunityIcons name="check-circle-outline" size={36} color={palette.green} />
          <AppText weight="semibold" display style={{ fontSize: 26, lineHeight: 32 }}>
            {en ? "Sent for review" : "পর্যালোচনার জন্য পাঠানো হয়েছে"}
          </AppText>
          <AppText style={{ fontSize: 15, lineHeight: 22, color: palette.muted }}>
            {en
              ? "You can use it now. Others will see it once the team has checked it against your photos, usually within a day. You get 10 points when it is approved."
              : "আপনি এখনই এটি ব্যবহার করতে পারবেন। টিম আপনার ছবির সাথে মিলিয়ে দেখার পর অন্যরা দেখবে, সাধারণত এক দিনের মধ্যে। অনুমোদন হলে ১০ পয়েন্ট পাবেন।"}
          </AppText>
        </View>
        <PrimaryButton title={en ? "Open the product" : "পণ্যটি খুলুন"} onPress={() => router.push({ pathname: "/product/[id]", params: { id: sentId } })} style={{ minHeight: 52 }} />
        <Pressable accessibilityRole="button" onPress={reset} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <AppText weight="medium" style={{ color: palette.green, fontSize: 14 }}>
            {en ? "Add another product" : "আরেকটি পণ্য যোগ করুন"}
          </AppText>
        </Pressable>
      </Screen>
    );
  }

  const step = (n: number, title: string) => (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
      <AppText display weight="semibold" style={{ fontSize: 15, color: palette.muted, fontVariant: ["tabular-nums"] }}>
        {n}
      </AppText>
      <AppText weight="semibold" style={{ fontSize: 16 }}>
        {title}
      </AppText>
    </View>
  );

  const scoreColor = (s: number) => (s >= 60 ? palette.green : s >= 40 ? palette.amberInk : palette.clay);
  const b = preview.data?.benchmark;

  return (
    <Screen contentStyle={{ gap: 24 }}>
      <PageHeader title={en ? "Add a product" : "পণ্য যোগ করুন"} back={router.canGoBack() ? () => router.back() : undefined} />
      <AppText style={{ fontSize: 15, lineHeight: 22, color: palette.muted, marginTop: -12 }}>
        {en
          ? "Photograph the pack and NutriScan reads the label for you. The team checks it before anyone else sees it."
          : "প্যাকেটের ছবি তুলুন, NutriScan লেবেল পড়ে দেবে। অন্যরা দেখার আগে টিম যাচাই করবে।"}
      </AppText>

      {!auth.session ? (
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center", padding: 14, borderRadius: 10, backgroundColor: palette.amberSoft }}>
          <MaterialCommunityIcons name="account-alert-outline" size={20} color={palette.amberInk} />
          <AppText style={{ flex: 1, fontSize: 14, color: palette.amberInk }}>
            {en ? "Sign in to read labels and send products." : "লেবেল পড়তে ও পণ্য পাঠাতে সাইন ইন করুন।"}
          </AppText>
          <Pressable accessibilityRole="button" onPress={() => router.push("/onboarding")} hitSlop={8}>
            <AppText weight="semibold" style={{ fontSize: 14, color: palette.amberInk, textDecorationLine: "underline" }}>
              {en ? "Sign in" : "সাইন ইন"}
            </AppText>
          </Pressable>
        </View>
      ) : null}

      {/* 1. Barcode */}
      <View style={{ gap: 10 }}>
        {step(1, en ? "Barcode" : "বারকোড")}
        <TextInput
          value={barcode}
          onChangeText={setBarcode}
          placeholder={en ? "Digits under the barcode" : "বারকোডের নিচের অঙ্কগুলো"}
          placeholderTextColor={palette.muted}
          keyboardType="number-pad"
          accessibilityLabel={en ? "Barcode" : "বারকোড"}
          style={[input, { fontVariant: ["tabular-nums"], letterSpacing: 1 }]}
        />
        {validCode && check.data ? (
          <BarcodeStatus
            state={check.data}
            language={language}
            onOpen={(id) => router.push({ pathname: "/product/[id]", params: { id } })}
            pendingId={communityId(code)}
          />
        ) : null}
      </View>

      <View style={{ gap: 24, opacity: blocked ? 0.4 : 1 }} pointerEvents={blocked ? "none" : "auto"}>
        {/* 2. Photos */}
        <View style={{ gap: 10 }}>
          {step(2, en ? "Photos of the pack" : "প্যাকেটের ছবি")}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <PhotoSlot label={en ? "Front" : "সামনে"} hint={en ? "Name and brand" : "নাম ও ব্র্যান্ড"} uri={front?.uri} onPress={() => addPhoto("front")} />
            <PhotoSlot label={en ? "Back" : "পেছনে"} hint={en ? "Nutrition table and ingredients" : "পুষ্টি তালিকা ও উপাদান"} uri={back?.uri} onPress={() => addPhoto("back")} />
          </View>
          {reading === "reading" ? (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <ActivityIndicator size="small" color={palette.green} />
              <AppText style={{ fontSize: 14, color: palette.muted }}>{en ? "Reading the label..." : "লেবেল পড়ছি..."}</AppText>
            </View>
          ) : readNote ? (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
              <MaterialCommunityIcons
                name={reading === "failed" ? "alert-circle-outline" : "text-recognition"}
                size={17}
                color={reading === "failed" ? palette.clay : palette.green}
                style={{ marginTop: 2 }}
              />
              <AppText style={{ flex: 1, fontSize: 14, lineHeight: 20, color: reading === "failed" ? palette.clay : palette.ink }}>{readNote}</AppText>
            </View>
          ) : (
            <AppText style={{ fontSize: 13, lineHeight: 19, color: palette.muted }}>
              {en ? "Take the back photo straight on, with the whole nutrition table in frame." : "পেছনের ছবি সোজা করে তুলুন, পুরো পুষ্টি তালিকা যেন ফ্রেমে থাকে।"}
            </AppText>
          )}
        </View>

        {/* 3. Details */}
        <View style={{ gap: 10 }}>
          {step(3, en ? "Product details" : "পণ্যের বিবরণ")}
          <TextInput value={name} onChangeText={setName} placeholder={en ? "Product name, as on the pack" : "পণ্যের নাম, প্যাকেটে যেমন লেখা"} placeholderTextColor={palette.muted} accessibilityLabel={en ? "Product name" : "পণ্যের নাম"} style={input} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TextInput value={brand} onChangeText={setBrand} placeholder={en ? "Brand" : "ব্র্যান্ড"} placeholderTextColor={palette.muted} accessibilityLabel={en ? "Brand" : "ব্র্যান্ড"} style={[input, { flex: 1.4 }]} />
            <TextInput value={netQuantity} onChangeText={setNetQuantity} placeholder={en ? "Size, e.g. 250 ml" : "পরিমাণ, যেমন ২৫০ মি.লি."} placeholderTextColor={palette.muted} accessibilityLabel={en ? "Pack size" : "প্যাকেটের পরিমাণ"} style={[input, { flex: 1 }]} />
          </View>
          <Choice options={KINDS.map((k) => ({ value: k.kind, label: tr(k.label) }))} value={kind} onChange={(v) => setKind(v as ProductKind)} />
          {kind === "food" ? (
            <>
              <AppText style={{ fontSize: 13, color: palette.muted, marginTop: 4 }}>
                {en ? "Aisle: decides which products it is compared with" : "তাক: কোন পণ্যের সাথে তুলনা হবে তা ঠিক করে"}
              </AppText>
              <Choice options={groups.map((g) => ({ value: g.group, label: tr(AISLE_LABEL[g.group] ?? { en: g.group, bn: g.group }) }))} value={group} onChange={setGroup} />
            </>
          ) : null}
        </View>

        {/* 4. Label */}
        <View style={{ gap: 10 }}>
          {step(4, kind === "food" ? (en ? `Nutrition ${per}` : `পুষ্টি তথ্য ${per}`) : en ? "Ingredients" : "উপাদান")}
          {kind === "food" ? (
            <View style={{ borderTopWidth: 3, borderTopColor: palette.ink }}>
              {FIELDS.map((f) => {
                const unsure = uncertain.includes(f.field);
                return (
                  <View key={f.field} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: palette.line }}>
                    <AppText style={{ flex: 1, fontSize: 15 }}>{tr(f.label)}</AppText>
                    {unsure ? (
                      <AppText weight="semibold" style={{ fontSize: 12, color: palette.amberInk }}>
                        {en ? "Check" : "মিলিয়ে নিন"}
                      </AppText>
                    ) : null}
                    <TextInput
                      value={values[f.field] ?? ""}
                      onChangeText={(v) => {
                        setValues((cur) => ({ ...cur, [f.field]: v }));
                        setUncertain((u) => u.filter((x) => x !== f.field));
                      }}
                      keyboardType="decimal-pad"
                      placeholder="-"
                      placeholderTextColor={palette.muted}
                      accessibilityLabel={`${tr(f.label)} ${f.unit} ${per}`}
                      style={[input, { width: 92, minHeight: 40, textAlign: "right", fontVariant: ["tabular-nums"], borderColor: unsure ? palette.amber : palette.line }]}
                    />
                    <AppText style={{ width: 34, fontSize: 13, color: palette.muted }}>{f.unit}</AppText>
                  </View>
                );
              })}
            </View>
          ) : null}
          <TextInput
            value={ingredients}
            onChangeText={setIngredients}
            multiline
            placeholder={en ? "Ingredients, copied from the pack" : "উপাদান, প্যাকেট থেকে"}
            placeholderTextColor={palette.muted}
            accessibilityLabel={en ? "Ingredients" : "উপাদান"}
            style={[input, { minHeight: 96, paddingTop: 12, textAlignVertical: "top" }]}
          />
        </View>

        {/* 5. Score */}
        {kind === "food" ? (
          <View style={{ gap: 10 }}>
            {step(5, en ? "Score" : "স্কোর")}
            {preview.data?.score != null ? (
              <View style={{ padding: 16, borderRadius: 12, backgroundColor: palette.card, gap: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                  <AppText display weight="semibold" style={{ fontSize: 40, lineHeight: 44, color: scoreColor(preview.data.score), fontVariant: ["tabular-nums"] }}>
                    {Math.round(preview.data.score)}
                  </AppText>
                  <AppText style={{ fontSize: 14, color: palette.muted }}>/100 · {preview.data.band}</AppText>
                </View>
                {b && b.peers > 0 ? (
                  <>
                    <AppText style={{ fontSize: 15, lineHeight: 22 }}>
                      {en
                        ? `Better than ${b.betterThan} of ${b.peers} ${tr(AISLE_LABEL[b.group] ?? { en: b.group, bn: b.group }).toLowerCase()} in NutriScan (#${b.rank}).`
                        : `NutriScan-এর ${b.peers}টি ${tr(AISLE_LABEL[b.group] ?? { en: b.group, bn: b.group })}-এর মধ্যে ${b.betterThan}টির চেয়ে ভালো (#${b.rank})।`}
                    </AppText>
                    <RankBar rank={b.rank} total={b.peers + 1} color={scoreColor(preview.data.score)} />
                    {b.best && b.best.score > preview.data.score ? (
                      <AppText style={{ fontSize: 14, color: palette.muted }}>
                        {en ? "Best in this aisle: " : "এই তাকে সেরা: "}
                        <AppText weight="semibold" style={{ fontSize: 14 }}>
                          {b.best.name} ({Math.round(b.best.score)})
                        </AppText>
                      </AppText>
                    ) : null}
                  </>
                ) : (
                  <AppText style={{ fontSize: 14, color: palette.muted }}>
                    {en ? "Nothing else in this aisle to compare with yet." : "এই তাকে তুলনা করার মতো আর কিছু এখনো নেই।"}
                  </AppText>
                )}
                <AppText style={{ fontSize: 12, lineHeight: 17, color: palette.muted }}>
                  {en ? "Same scoring rules as every other product. Missing values are estimated, so the score may move a little after review." : "অন্য সব পণ্যের মতো একই নিয়মে স্কোর। না থাকা মান আনুমানিক, তাই পর্যালোচনার পর স্কোর একটু বদলাতে পারে।"}
                </AppText>
              </View>
            ) : (
              <AppText style={{ fontSize: 14, color: palette.muted }}>
                {en ? "Fill in at least 3 values to see the score." : "স্কোর দেখতে অন্তত ৩টি মান দিন।"}
              </AppText>
            )}
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          {error ? <AppText style={{ color: palette.clay, fontSize: 14 }}>{error}</AppText> : null}
          <PrimaryButton
            title={submit.isPending ? (en ? "Sending..." : "পাঠানো হচ্ছে...") : en ? "Send for review" : "পর্যালোচনার জন্য পাঠান"}
            disabled={Boolean(missing.length) || submit.isPending || !auth.session}
            onPress={() => void send()}
            style={{ minHeight: 52 }}
          />
          {missing.length ? (
            <AppText style={{ fontSize: 13, color: palette.muted, textAlign: "center" }}>
              {en ? `Still needed: ${missing.join(", ")}` : `এখনো দরকার: ${missing.join(", ")}`}
            </AppText>
          ) : null}
        </View>
      </View>

      {mine.data?.length ? (
        <View style={{ gap: 4 }}>
          <SectionHeading title={en ? "Your submissions" : "আপনার জমা"} />
          {mine.data.map((c) => {
            const status: Record<string, [string, string, string]> = {
              submitted: ["Waiting for review", "পর্যালোচনার অপেক্ষায়", palette.amberInk],
              in_review: ["In review", "পর্যালোচনায়", palette.amberInk],
              approved: ["In NutriScan", "NutriScan-এ যুক্ত", palette.green],
              rejected: ["Not accepted", "গৃহীত হয়নি", palette.clay],
            };
            const [sEn, sBn, color] = status[c.status] ?? [c.status, c.status, palette.muted];
            const open = c.status !== "rejected";
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                disabled={!open}
                onPress={() => router.push({ pathname: "/product/[id]", params: { id: communityId(c.barcode) } })}
                style={({ pressed }) => ({ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: palette.line, opacity: pressed ? 0.7 : 1, gap: 2 })}
              >
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <AppText weight="medium" style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>
                    {c.name}
                  </AppText>
                  <AppText weight="medium" style={{ fontSize: 13, color }}>
                    {en ? sEn : sBn}
                  </AppText>
                </View>
                <AppText style={{ fontSize: 13, color: palette.muted }}>{c.reviewerNote || c.brand || c.barcode}</AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </Screen>
  );
}

function BarcodeStatus({
  state,
  language,
  onOpen,
  pendingId,
}: {
  state: { state: "new" } | { state: "in_catalog"; id: string; name: string } | { state: "pending_mine"; contributionId: number } | { state: "pending_other" };
  language: Language;
  onOpen: (id: string) => void;
  pendingId: string;
}) {
  const palette = usePalette();
  const en = language === "en";
  const [icon, color, text, openId] =
    state.state === "new"
      ? (["check-circle-outline", palette.green, en ? "Not in NutriScan yet. Thanks for adding it." : "NutriScan-এ এখনো নেই। যোগ করার জন্য ধন্যবাদ।", null] as const)
      : state.state === "in_catalog"
        ? (["information-outline", palette.ink, en ? `Already in NutriScan: ${state.name}` : `NutriScan-এ আগে থেকেই আছে: ${state.name}`, state.id] as const)
        : state.state === "pending_mine"
          ? (["clock-outline", palette.amberInk, en ? "You already sent this one. It's waiting for review." : "আপনি এটি আগেই পাঠিয়েছেন, পর্যালোচনার অপেক্ষায়।", pendingId] as const)
          : (["clock-outline", palette.amberInk, en ? "Someone already sent this product. It will appear once the team approves it." : "অন্য কেউ এটি আগেই পাঠিয়েছেন। টিম অনুমোদন দিলে দেখা যাবে।", null] as const);
  return (
    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
      <MaterialCommunityIcons name={icon} size={17} color={color} />
      <AppText style={{ flex: 1, fontSize: 14, lineHeight: 20, color }}>{text}</AppText>
      {openId ? (
        <Pressable accessibilityRole="button" onPress={() => onOpen(openId)} hitSlop={8}>
          <AppText weight="semibold" style={{ fontSize: 14, color: palette.green }}>
            {en ? "Open" : "খুলুন"}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function Choice({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => ({
              minHeight: 36,
              paddingHorizontal: 12,
              justifyContent: "center",
              borderRadius: 8,
              borderWidth: 1,
              borderColor: on ? palette.ink : palette.line,
              backgroundColor: on ? palette.ink : palette.card,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <AppText weight="medium" style={{ fontSize: 13, color: on ? palette.paper : palette.ink }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function PhotoSlot({ label, hint, uri, onPress }: { label: string; hint: string; uri?: string; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${hint}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 150,
        borderRadius: 10,
        borderWidth: uri ? 0 : 1,
        borderStyle: "dashed",
        borderColor: palette.line,
        backgroundColor: palette.card,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        opacity: pressed ? 0.85 : 1,
        padding: 10,
      })}
    >
      {uri ? (
        <>
          <Image source={{ uri }} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ position: "absolute", left: 8, bottom: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: palette.card }}>
            <AppText weight="semibold" style={{ fontSize: 12 }}>
              {label}
            </AppText>
          </View>
        </>
      ) : (
        <>
          <MaterialCommunityIcons name="camera-plus-outline" size={24} color={palette.muted} />
          <AppText weight="semibold" style={{ fontSize: 14, marginTop: 6 }}>
            {label}
          </AppText>
          <AppText style={{ fontSize: 12, color: palette.muted, textAlign: "center", marginTop: 2 }}>{hint}</AppText>
        </>
      )}
    </Pressable>
  );
}

/** Where the product sits in its aisle: one dot per product, this one highlighted. */
function RankBar({ rank, total, color }: { rank: number; total: number; color: string }) {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: "row", gap: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i === rank - 1 ? color : palette.line }} />
      ))}
    </View>
  );
}

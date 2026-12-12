import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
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
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AppText,
  Card,
  Glow,
  GradientPanel,
  Screen,
  fontFamily,
  useElevation,
  useGradients,
  usePalette,
} from "@/components/nutriscan-ui";
import { RADIUS } from "@/lib/design/tokens";
import { MarkdownView } from "@/components/nouri/markdown-view";
import { hideTrailingMarker } from "@/shared/nouri-text";
import { NouriProductCard } from "@/components/nouri/product-card";
import { getSuggestedQuestions } from "@/lib/nouri-engine";
import { streamNouri, NouriStreamError } from "@/lib/nouri-stream";
import { useAuth } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import { productById, productName, products } from "@/lib/nutriscan-data";
import type { Language } from "@/lib/nutriscan-data";
import { useNutriScan, type NouriMessage } from "@/lib/nutriscan-state";

const nouriMark = require("../../assets/images/nutriscan-mark.png");

/** One short fade and rise when a message enters. Nothing loops. */
function Appear({ children }: { children: React.ReactNode }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [v]);
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Live status while Nouri works: a breathing dot is honest here because something is running. */
function WorkingLine({ label }: { label: string }) {
  const palette = usePalette();
  const [v] = useState(() => new Animated.Value(0.35));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.35, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 24 }}>
      <Animated.View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: palette.green, opacity: v }} />
      <AppText style={{ fontSize: 13, color: palette.muted }} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Nouri identity                                                      */
/* ------------------------------------------------------------------ */

/** The assistant avatar: the brand mark on a soft plate. */
function NouriAvatar({ size = 30 }: { size?: number }) {
  const palette = usePalette();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: palette.greenSoft,
        borderWidth: 1,
        borderColor: palette.line,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Image source={nouriMark} resizeMode="cover" style={{ width: size, height: size }} />
    </View>
  );
}

function NouriHero({
  language,
  compact,
  onNewChat,
}: {
  language: Language;
  compact: boolean;
  onNewChat?: () => void;
}) {
  const palette = usePalette();
  const gradients = useGradients();
  const shadow = useElevation();
  const en = language === "en";

  return (
    <GradientPanel
      colors={gradients.heroSoft}
      radius={RADIUS.xxl}
      style={{
        paddingTop: compact ? 12 : 18,
        paddingHorizontal: 18,
        paddingBottom: compact ? 12 : 18,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: palette.line,
        ...shadow.subtle,
      }}
    >
      <Glow
        color={palette.glow}
        size={compact ? 170 : 250}
        style={{ top: compact ? -70 : -90, right: -70 }}
      />
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <View style={{ flex: 1, gap: compact ? 2 : 5, minWidth: 0 }}>
          <AppText
            display
            weight="bold"
            style={{
              fontSize: compact ? 22 : 31,
              lineHeight: compact ? 28 : 37,
              letterSpacing: -0.6,
            }}
          >
            Nouri
          </AppText>
          <AppText
            weight="semibold"
            style={{ fontSize: compact ? 12 : 13.5, lineHeight: compact ? 16 : 19 }}
          >
            {en ? "Your AI Health Assistant" : "আপনার এআই স্বাস্থ্য সহায়ক"}
          </AppText>
          {!compact ? (
            <AppText
              style={{
                fontSize: 13.5,
                lineHeight: 20,
                color: palette.muted,
                marginTop: 3,
                maxWidth: 240,
              }}
            >
              {en
                ? "Ask anything about nutrition, ingredients, or make healthier choices!"
                : "পুষ্টি, উপাদান বা স্বাস্থ্যকর সিদ্ধান্ত নিয়ে যা খুশি জিজ্ঞাসা করুন!"}
            </AppText>
          ) : null}
        </View>
        <View
          style={{
            width: compact ? 46 : 88,
            height: compact ? 46 : 88,
            borderRadius: compact ? 16 : 44,
            backgroundColor: palette.card,
            borderWidth: 1,
            borderColor: palette.line,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            ...shadow.subtle,
          }}
        >
          <Image source={nouriMark} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
        </View>
      </View>
      {compact && onNewChat ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en ? "New chat" : "নতুন চ্যাট"}
          onPress={onNewChat}
          hitSlop={6}
          style={({ pressed }) => ({
            alignSelf: "flex-start",
            marginTop: 10,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            minHeight: 34,
            paddingHorizontal: 11,
            borderRadius: RADIUS.pill,
            backgroundColor: palette.card,
            borderWidth: 1,
            borderColor: palette.line,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <MaterialCommunityIcons name="square-edit-outline" size={14} color={palette.green} />
          <AppText weight="semibold" style={{ color: palette.green, fontSize: 11.5 }}>
            {en ? "New chat" : "নতুন চ্যাট"}
          </AppText>
        </Pressable>
      ) : null}
    </GradientPanel>
  );
}

const QUESTION_ICONS = ["food-apple-outline", "flask-outline", "cup-outline", "cookie-outline"] as const;

function QuickQuestion({ text, index, onPress }: { text: string; index: number; onPress: () => void }) {
  const palette = usePalette();
  const shadow = useElevation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={onPress}
      style={({ pressed }) => ({
        width: "48.4%",
        minHeight: 86,
        borderRadius: RADIUS.lg,
        backgroundColor: palette.card,
        borderWidth: 1,
        borderColor: palette.line,
        padding: 10,
        gap: 8,
        justifyContent: "space-between",
        ...shadow.subtle,
        opacity: pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 11,
            backgroundColor: palette.iconPlate,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons
            name={QUESTION_ICONS[index % QUESTION_ICONS.length]}
            size={16}
            color={palette.green}
          />
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={16}
          color={palette.muted}
          style={{ marginLeft: "auto" }}
        />
      </View>
      <AppText weight="medium" numberOfLines={3} style={{ fontSize: 12, lineHeight: 17 }}>
        {text}
      </AppText>
    </Pressable>
  );
}


const ERRORS: Record<string, { en: string; bn: string }> = {
  daily_limit: {
    en: "You have used today's Nouri messages. A Nouri Chat Pass or Premium gives you more.",
    bn: "আজকের নৌরি বার্তা শেষ। নৌরি চ্যাট পাস বা প্রিমিয়ামে আরও বার্তা পাবেন।",
  },
  ai_busy: { en: "Nouri is busy right now. Try again in a minute.", bn: "নৌরি এখন ব্যস্ত। এক মিনিট পরে আবার চেষ্টা করুন।" },
  ai_budget: { en: "Nouri is paused for the rest of the month.", bn: "এই মাসে নৌরি বিরতিতে আছে।" },
  ai_unavailable: { en: "Nouri could not answer. Try again.", bn: "নৌরি উত্তর দিতে পারেনি। আবার চেষ্টা করুন।" },
  UNAUTHORIZED: { en: "Your session ended. Sign in again to chat.", bn: "সেশন শেষ। আবার সাইন ইন করুন।" },
  stopped: { en: "Stopped.", bn: "থামানো হয়েছে।" },
};
const errorText = (code: string, language: Language) => (ERRORS[code] ?? ERRORS.ai_unavailable)[language];

/** Product names (lower-cased) -> id, so bold names in an answer link to their page. */
const PRODUCT_LINKS = new Map(products.map((p) => [p.name.en.toLowerCase(), p.id]));

export default function NouriTab() {
  const router = useRouter();
  const palette = usePalette();
  const shadow = useElevation();
  const { language, healthProfile, history, nouriHistory, addNouriMessage, clearNouriHistory } = useNutriScan();
  const en = language === "en";

  const [inputText, setInputText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [lastFailed, setLastFailed] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const lastProductId = history[0]?.productId;
  const lastProduct = productById(lastProductId);

  const auth = useAuth();
  const userId = auth.session?.user.id ?? null;
  const memories = trpc.nouri.memories.useQuery(undefined, { enabled: Boolean(userId) });
  const setMemory = trpc.nouri.setMemory.useMutation({ onSuccess: () => memories.refetch() });
  const proposed = (memories.data ?? []).filter((m) => m.status === "proposed").slice(0, 2);

  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const conversationKey = userId ? `nouri-conversation:${userId}` : null;
  useEffect(() => {
    if (!conversationKey) return;
    AsyncStorage.getItem(conversationKey).then((v) => setConversationId(v ?? undefined));
  }, [conversationKey]);

  const profileCount =
    healthProfile.healthConditions.filter((x) => x !== "none").length +
    healthProfile.foodAllergies.filter((x) => x !== "none").length +
    healthProfile.dietaryRestrictions.length +
    healthProfile.nutritionGoals.length;

  const suggestions = useMemo(() => getSuggestedQuestions(language, healthProfile), [language, healthProfile]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, []);
  useEffect(() => {
    // Never scroll the welcome hero away on first mount.
    if (nouriHistory.length === 0) return;
    scrollToEnd();
  }, [nouriHistory.length, status, scrollToEnd]);
  // While text streams in, follow it without animating every frame.
  useEffect(() => {
    if (draft) scrollRef.current?.scrollToEnd({ animated: false });
  }, [draft]);

  const newChat = () => {
    abortRef.current?.abort();
    clearNouriHistory();
    setConversationId(undefined);
    setLastFailed(null);
    if (conversationKey) void AsyncStorage.removeItem(conversationKey);
  };

  const send = async (override?: string) => {
    const text = (override ?? inputText).trim();
    if (!text || busy) return;
    if (override === undefined) setInputText("");
    setLastFailed(null);
    addNouriMessage({ role: "user", text });

    if (!userId) {
      addNouriMessage({
        role: "nouri",
        notice: true,
        text:
          language === "en"
            ? "Sign in to chat with Nouri. Answers use your health profile, so they need an account."
            : "নৌরির সঙ্গে কথা বলতে সাইন ইন করুন। উত্তরে আপনার স্বাস্থ্য প্রোফাইল ব্যবহার হয়, তাই অ্যাকাউন্ট লাগে।",
      });
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setDraft("");
    setStatus(language === "en" ? "Reading your question" : "প্রশ্নটি পড়ছি");
    let streamed = "";
    try {
      const reply = await streamNouri(
        { conversationId, message: text, productId: lastProductId },
        {
          onStatus: (label) => setStatus(label),
          onDelta: (t) => {
            streamed += t;
            setDraft(streamed);
            setStatus(null);
          },
          onReset: () => {
            streamed = "";
            setDraft("");
          },
        },
        controller.signal,
      );
      if (reply.conversationId !== conversationId) {
        setConversationId(reply.conversationId);
        if (conversationKey) void AsyncStorage.setItem(conversationKey, reply.conversationId);
      }
      addNouriMessage({ role: "nouri", text: reply.text, products: reply.products, followups: reply.followups });
      if (reply.proposedPreferences.length) void memories.refetch();
    } catch (err) {
      const aborted = controller.signal.aborted;
      const code = aborted ? "stopped" : err instanceof NouriStreamError ? err.message : "ai_unavailable";
      if (aborted && streamed.trim()) {
        addNouriMessage({ role: "nouri", text: streamed });
      } else {
        addNouriMessage({ role: "nouri", notice: true, text: errorText(code, language) });
        if (!aborted) setLastFailed(text);
      }
      if (code === "daily_limit") router.push("/account/premium" as any);
    } finally {
      abortRef.current = null;
      setBusy(false);
      setStatus(null);
      setDraft("");
    }
  };

  const openProduct = (id: string) => router.push({ pathname: "/product/[id]", params: { id } });
  const canSend = inputText.trim().length > 0 && !busy;
  const lastNouriIndex = (() => {
    for (let i = nouriHistory.length - 1; i >= 0; i--) if (nouriHistory[i].role === "nouri") return i;
    return -1;
  })();

  const empty = nouriHistory.length === 0;

  const renderMessage = (msg: NouriMessage, index: number) => {
    if (msg.role === "user") {
      return (
        <Appear key={msg.id}>
          <View
            style={{
              alignSelf: "flex-end",
              maxWidth: "84%",
              backgroundColor: palette.green,
              borderRadius: 18,
              borderBottomRightRadius: 6,
              paddingHorizontal: 14,
              paddingVertical: 10,
              ...shadow.subtle,
            }}
          >
            <AppText style={{ fontSize: 15, lineHeight: 22, color: palette.onGreen }}>{msg.text}</AppText>
          </View>
        </Appear>
      );
    }
    const cards = (msg.products ?? []).map((id) => productById(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
    const isLast = index === lastNouriIndex && !busy;
    return (
      <Appear key={msg.id}>
        <View style={{ flexDirection: "row", gap: 9, alignItems: "flex-start" }}>
          <View style={{ marginTop: 1 }}>
            <NouriAvatar size={30} />
          </View>
          <View style={{ flex: 1, gap: 9, minWidth: 0 }}>
            {msg.notice ? (
              <View style={{ gap: 8 }}>
                <AppText style={{ fontSize: 13.5, lineHeight: 20, color: palette.clayInk }}>{msg.text}</AppText>
                {isLast && lastFailed ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => send(lastFailed)}
                    style={({ pressed }) => ({
                      alignSelf: "flex-start",
                      opacity: pressed ? 0.7 : 1,
                      minHeight: 32,
                      justifyContent: "center",
                    })}
                  >
                    <AppText weight="semibold" style={{ fontSize: 13, color: palette.green }}>
                      {language === "en" ? "Try again" : "আবার চেষ্টা করুন"}
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <View
                style={{
                  backgroundColor: palette.bubble,
                  borderRadius: 18,
                  borderTopLeftRadius: 6,
                  borderWidth: 1,
                  borderColor: palette.line,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                }}
              >
                <MarkdownView text={msg.text} productLinks={PRODUCT_LINKS} onProductPress={openProduct} />
              </View>
            )}
            {cards.length ? (
              <View style={{ gap: 8 }}>
                {cards.map((p) => (
                  <NouriProductCard key={p.id} product={p} language={language} onPress={() => openProduct(p.id)} />
                ))}
              </View>
            ) : null}
            {isLast && msg.followups?.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {msg.followups.map((q) => (
                  <Pressable
                    key={q}
                    accessibilityRole="button"
                    onPress={() => send(q)}
                    style={({ pressed }) => ({
                      minHeight: 36,
                      maxWidth: "100%",
                      justifyContent: "center",
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: RADIUS.pill,
                      borderWidth: 1,
                      borderColor: palette.line,
                      backgroundColor: palette.card,
                      opacity: pressed ? 0.8 : 1,
                    })}
                  >
                    <AppText style={{ fontSize: 12.5, color: palette.ink }}>{q}</AppText>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </Appear>
    );
  };

  return (
    <Screen scroll={false} contentStyle={{ flex: 1, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
      >
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 20, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <NouriHero
            language={language}
            compact={!empty}
            onNewChat={empty ? undefined : newChat}
          />

          {empty ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={en ? "Edit health profile" : "স্বাস্থ্য প্রোফাইল সম্পাদনা"}
                onPress={() => router.push("/account/health-profile" as any)}
                style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
              >
                <Card
                  variant="flat"
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 11,
                    paddingVertical: 11,
                    paddingHorizontal: 12,
                  }}
                >
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 12,
                      backgroundColor: palette.iconPlate,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MaterialCommunityIcons name="leaf" size={17} color={palette.green} />
                  </View>
                  <View style={{ flex: 1, gap: 1, minWidth: 0 }}>
                    <AppText weight="semibold" style={{ fontSize: 12, lineHeight: 16 }}>
                      {en
                        ? `Based on ${products.length}+ product data and your health profile`
                        : `${products.length}+ পণ্যের তথ্য ও আপনার স্বাস্থ্য প্রোফাইলের ভিত্তিতে`}
                    </AppText>
                    <AppText style={{ fontSize: 11, lineHeight: 15, color: palette.muted }}>
                      {profileCount > 0
                        ? en
                          ? `Personalized and reliable advice · ${profileCount} profile items`
                          : `ব্যক্তিগত ও নির্ভরযোগ্য পরামর্শ · ${profileCount}টি তথ্য`
                        : en
                          ? "Get personalized and reliable advice"
                          : "ব্যক্তিগত ও নির্ভরযোগ্য পরামর্শ পান"}
                    </AppText>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 1 }}>
                    <AppText weight="semibold" style={{ fontSize: 11.5, color: palette.green }}>
                      {en ? "Edit" : "সম্পাদনা"}
                    </AppText>
                    <MaterialCommunityIcons name="chevron-right" size={14} color={palette.green} />
                  </View>
                </Card>
              </Pressable>

              <View style={{ gap: 10 }}>
                <AppText display weight="semibold" style={{ fontSize: 16, lineHeight: 22 }}>
                  {en ? "Quick Questions" : "দ্রুত প্রশ্ন"}
                </AppText>
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    rowGap: 10,
                  }}
                >
                  {suggestions.slice(0, 4).map((q, i) => (
                    <QuickQuestion key={q} text={q} index={i} onPress={() => send(q)} />
                  ))}
                </View>
              </View>

              {lastProduct ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    send(
                      en
                        ? `Tell me about ${productName(lastProduct, "en")}`
                        : `${productName(lastProduct, "bn")} সম্পর্কে বলো`,
                    )
                  }
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    padding: 8,
                    paddingRight: 12,
                    borderRadius: RADIUS.lg,
                    backgroundColor: palette.card,
                    borderWidth: 1,
                    borderColor: palette.line,
                    opacity: pressed ? 0.86 : 1,
                  })}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: palette.photo,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Image source={lastProduct.image} resizeMode="contain" style={{ width: 38, height: 38 }} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText style={{ fontSize: 11, color: palette.muted }}>
                      {en ? "LAST VIEWED" : "সর্বশেষ দেখা"}
                    </AppText>
                    <AppText weight="semibold" numberOfLines={1} style={{ fontSize: 13.5 }}>
                      {productName(lastProduct, language)}
                    </AppText>
                  </View>
                  <AppText weight="semibold" style={{ fontSize: 12.5, color: palette.green }}>
                    {en ? "Ask" : "জিজ্ঞাসা"}
                  </AppText>
                </Pressable>
              ) : null}

              <View style={{ gap: 9 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
                  <NouriAvatar size={32} />
                  <AppText weight="semibold" style={{ fontSize: 15 }}>
                    {en ? "I'm Nouri!" : "আমি নৌরি!"}
                  </AppText>
                </View>
                <View
                  style={{
                    backgroundColor: palette.bubble,
                    borderRadius: 18,
                    borderTopLeftRadius: 6,
                    borderWidth: 1,
                    borderColor: palette.line,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                  }}
                >
                  <AppText style={{ fontSize: 13.5, lineHeight: 20 }}>
                    {en
                      ? "Feel free to ask me anything about nutrition, ingredients, or healthier choices."
                      : "পুষ্টি, উপাদান বা স্বাস্থ্যকর সিদ্ধান্ত নিয়ে আমাকে নির্দ্বিধায় জিজ্ঞাসা করুন।"}
                  </AppText>
                </View>
              </View>
            </>
          ) : (
            nouriHistory.map(renderMessage)
          )}

          {busy ? (
            <View style={{ flexDirection: "row", gap: 9, alignItems: "flex-start" }}>
              <View style={{ marginTop: 1 }}>
                <NouriAvatar size={30} />
              </View>
              <View style={{ flex: 1, gap: 8, minWidth: 0 }}>
              {draft && hideTrailingMarker(draft) ? (
                <View
                  style={{
                    backgroundColor: palette.bubble,
                    borderRadius: 18,
                    borderTopLeftRadius: 6,
                    borderWidth: 1,
                    borderColor: palette.line,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                  }}
                >
                  <MarkdownView text={hideTrailingMarker(draft)} />
                </View>
              ) : null}
              {status ? <WorkingLine label={status} /> : !draft ? <WorkingLine label={language === "en" ? "Writing" : "লিখছি"} /> : null}
              </View>
            </View>
          ) : null}
        </ScrollView>

        {proposed.length ? (
          <View style={{ paddingHorizontal: 20, paddingBottom: 8, gap: 6, width: "100%", maxWidth: 680, alignSelf: "center" }}>
            {proposed.map((m) => (
              <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.card }}>
                <AppText style={{ flex: 1, fontSize: 13 }}>
                  {language === "en" ? `Remember "${m.text}"?` : `মনে রাখব "${m.text}"?`}
                </AppText>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setMemory.mutate({ id: m.id, status: "confirmed" })}>
                  <AppText weight="semibold" style={{ fontSize: 13, color: palette.green }}>
                    {language === "en" ? "Remember" : "মনে রাখো"}
                  </AppText>
                </Pressable>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setMemory.mutate({ id: m.id, status: "rejected" })}>
                  <AppText weight="semibold" style={{ fontSize: 13, color: palette.muted }}>
                    {language === "en" ? "No" : "না"}
                  </AppText>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, width: "100%", maxWidth: 712, alignSelf: "center" }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              gap: 8,
              paddingLeft: 16,
              paddingRight: 6,
              paddingVertical: 6,
              minHeight: 56,
              borderRadius: 28,
              borderWidth: 1.5,
              borderColor: inputText ? palette.green : palette.line,
              backgroundColor: palette.card,
              ...shadow.card,
            }}
          >
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder={language === "en" ? "Ask a question..." : "একটি প্রশ্ন করুন..."}
              placeholderTextColor={palette.muted}
              multiline
              maxLength={1500}
              numberOfLines={1}
              onKeyPress={(e) => {
                // Web: Enter sends, Shift+Enter adds a line.
                const ne = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
                if (Platform.OS === "web" && ne.key === "Enter" && !ne.shiftKey) {
                  (e as unknown as { preventDefault?: () => void }).preventDefault?.();
                  void send();
                }
              }}
              style={{
                flex: 1,
                minHeight: 36,
                maxHeight: 120,
                paddingVertical: 8,
                fontSize: 15,
                lineHeight: 21,
                color: palette.ink,
                fontFamily: fontFamily(language, "regular"),
                ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
              }}
              accessibilityLabel={language === "en" ? "Message Nouri" : "নৌরিকে বার্তা লিখুন"}
            />
            {busy ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={language === "en" ? "Stop" : "থামান"}
                onPress={() => abortRef.current?.abort()}
                style={({ pressed }) => ({
                  width: 46,
                  height: 46,
                  borderRadius: 23,
                  backgroundColor: palette.ink,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <View style={{ width: 11, height: 11, borderRadius: 2, backgroundColor: palette.paper }} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={language === "en" ? "Send" : "পাঠান"}
                accessibilityState={{ disabled: !canSend }}
                disabled={!canSend}
                onPress={() => send()}
                style={({ pressed }) => ({
                  width: 46,
                  height: 46,
                  borderRadius: 23,
                  backgroundColor: canSend ? palette.green : palette.neutralSoft,
                  alignItems: "center",
                  justifyContent: "center",
                  ...(canSend ? shadow.green : shadow.subtle),
                  opacity: pressed ? 0.85 : 1,
                  transform: [{ scale: pressed ? 0.95 : 1 }],
                })}
              >
                <MaterialCommunityIcons name="arrow-up" size={22} color={canSend ? palette.onGreen : palette.muted} />
              </Pressable>
            )}
          </View>
        </View>

        <View
          style={{
            width: "100%",
            backgroundColor: palette.surfaceAlt,
            borderTopWidth: 1,
            borderTopColor: palette.line,
            paddingHorizontal: 24,
            paddingVertical: 9,
          }}
        >
          <AppText
            style={{
              fontSize: 10.5,
              lineHeight: 14.5,
              color: palette.muted,
              textAlign: "center",
            }}
          >
            {en
              ? "AI responses are for guidance only. Always check product labels and consult a healthcare professional if needed."
              : "এআই উত্তর কেবল নির্দেশনার জন্য। সবসময় পণ্যের লেবেল দেখুন এবং প্রয়োজনে চিকিৎসকের পরামর্শ নিন।"}
          </AppText>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

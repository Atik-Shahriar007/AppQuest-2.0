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
import { AppText, Screen, fontFamily, usePalette } from "@/components/nutriscan-ui";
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

function NouriLabel() {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Image source={nouriMark} style={{ width: 18, height: 18, borderRadius: 4 }} />
      <AppText weight="semibold" style={{ fontSize: 12, color: palette.muted }}>
        Nouri
      </AppText>
    </View>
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
  const { language, healthProfile, history, nouriHistory, addNouriMessage, clearNouriHistory } = useNutriScan();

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
  useEffect(scrollToEnd, [nouriHistory.length, status, scrollToEnd]);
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

  const renderMessage = (msg: NouriMessage, index: number) => {
    if (msg.role === "user") {
      return (
        <Appear key={msg.id}>
          <View
            style={{
              alignSelf: "flex-end",
              maxWidth: "84%",
              backgroundColor: palette.green,
              borderRadius: 14,
              borderBottomRightRadius: 4,
              paddingHorizontal: 14,
              paddingVertical: 10,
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
        <View style={{ gap: 10 }}>
          <NouriLabel />
          {msg.notice ? (
            <View style={{ gap: 8 }}>
              <AppText style={{ fontSize: 14, lineHeight: 21, color: palette.clayInk }}>{msg.text}</AppText>
              {isLast && lastFailed ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => send(lastFailed)}
                  style={({ pressed }) => ({ alignSelf: "flex-start", opacity: pressed ? 0.7 : 1, minHeight: 32, justifyContent: "center" })}
                >
                  <AppText weight="semibold" style={{ fontSize: 13, color: palette.green }}>
                    {language === "en" ? "Try again" : "আবার চেষ্টা করুন"}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <MarkdownView text={msg.text} productLinks={PRODUCT_LINKS} onProductPress={openProduct} />
          )}
          {cards.length ? (
            <View style={{ gap: 8, marginTop: 2 }}>
              {cards.map((p) => (
                <NouriProductCard key={p.id} product={p} language={language} onPress={() => openProduct(p.id)} />
              ))}
            </View>
          ) : null}
          {isLast && msg.followups?.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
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
                    paddingVertical: 6,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: palette.line,
                    backgroundColor: pressed ? palette.neutralSoft : "transparent",
                  })}
                >
                  <AppText style={{ fontSize: 13, color: palette.ink }}>{q}</AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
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
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingHorizontal: 20,
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderBottomColor: palette.line,
          }}
        >
          <AppText display weight="semibold" style={{ fontSize: 20, flex: 1 }}>
            Nouri
          </AppText>
          {nouriHistory.length ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={language === "en" ? "New chat" : "নতুন চ্যাট"}
              onPress={newChat}
              hitSlop={6}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                minHeight: 36,
                paddingHorizontal: 8,
                borderRadius: 8,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <MaterialCommunityIcons name="square-edit-outline" size={18} color={palette.ink} />
              <AppText weight="medium" style={{ fontSize: 13 }}>
                {language === "en" ? "New chat" : "নতুন চ্যাট"}
              </AppText>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 20, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {nouriHistory.length === 0 ? (
            <View style={{ gap: 20, paddingTop: 12 }}>
              <View style={{ gap: 8 }}>
                <AppText display weight="semibold" style={{ fontSize: 24, lineHeight: 30 }}>
                  {language === "en" ? "Ask about any pack in the catalog" : "ক্যাটালগের যেকোনো প্যাকেট নিয়ে জিজ্ঞাসা করুন"}
                </AppText>
                <AppText style={{ fontSize: 15, lineHeight: 22, color: palette.ink }}>
                  {language === "en"
                    ? `Nouri reads the label data of ${products.length} products and your health profile. It can be wrong, so check the pack for allergens.`
                    : `নৌরি ${products.length}টি পণ্যের লেবেল তথ্য ও আপনার স্বাস্থ্য প্রোফাইল দেখে উত্তর দেয়। ভুল হতে পারে, তাই অ্যালার্জেনের জন্য প্যাকেট দেখুন।`}
                </AppText>
              </View>

              {lastProduct ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    send(
                      language === "en"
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
                    borderRadius: 10,
                    backgroundColor: palette.card,
                    borderWidth: 1,
                    borderColor: palette.line,
                    opacity: pressed ? 0.86 : 1,
                  })}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 6, backgroundColor: palette.photo, alignItems: "center", justifyContent: "center" }}>
                    <Image source={lastProduct.image} resizeMode="contain" style={{ width: 38, height: 38 }} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText style={{ fontSize: 12, color: palette.muted }}>
                      {language === "en" ? "Last viewed" : "সর্বশেষ দেখা"}
                    </AppText>
                    <AppText weight="semibold" numberOfLines={1} style={{ fontSize: 14 }}>
                      {productName(lastProduct, language)}
                    </AppText>
                  </View>
                  <AppText weight="semibold" style={{ fontSize: 13, color: palette.green }}>
                    {language === "en" ? "Ask" : "জিজ্ঞাসা"}
                  </AppText>
                </Pressable>
              ) : null}

              <View>
                {suggestions.map((q, i) => (
                  <Pressable
                    key={q}
                    accessibilityRole="button"
                    onPress={() => send(q)}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      minHeight: 48,
                      borderTopWidth: i === 0 ? 3 : 1,
                      borderTopColor: i === 0 ? palette.ink : palette.line,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <AppText style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{q}</AppText>
                    <MaterialCommunityIcons name="arrow-top-right" size={18} color={palette.muted} />
                  </Pressable>
                ))}
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/account/health-profile" as any)}
                style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, minHeight: 32, justifyContent: "center" })}
              >
                <AppText style={{ fontSize: 13, color: palette.muted }}>
                  {language === "en"
                    ? profileCount > 0
                      ? `Answers use ${profileCount} items from your health profile. `
                      : "Add conditions or allergies to your health profile for personal answers. "
                    : profileCount > 0
                      ? `উত্তরে আপনার স্বাস্থ্য প্রোফাইলের ${profileCount}টি তথ্য ব্যবহার হয়। `
                      : "ব্যক্তিগত উত্তরের জন্য স্বাস্থ্য প্রোফাইল পূরণ করুন। "}
                  <AppText weight="semibold" style={{ fontSize: 13, color: palette.green }}>
                    {language === "en" ? "Edit profile" : "প্রোফাইল সম্পাদনা"}
                  </AppText>
                </AppText>
              </Pressable>
            </View>
          ) : (
            nouriHistory.map(renderMessage)
          )}

          {busy ? (
            <View style={{ gap: 10 }}>
              <NouriLabel />
              {draft && hideTrailingMarker(draft) ? <MarkdownView text={hideTrailingMarker(draft)} /> : null}
              {status ? <WorkingLine label={status} /> : !draft ? <WorkingLine label={language === "en" ? "Writing" : "লিখছি"} /> : null}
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

        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, width: "100%", maxWidth: 712, alignSelf: "center" }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              gap: 8,
              paddingLeft: 14,
              paddingRight: 6,
              paddingVertical: 6,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: inputText ? palette.muted : palette.line,
              backgroundColor: palette.card,
            }}
          >
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder={language === "en" ? "Ask about a product or ingredient" : "পণ্য বা উপাদান নিয়ে জিজ্ঞাসা করুন"}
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
                  width: 36,
                  height: 36,
                  borderRadius: 8,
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
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  backgroundColor: canSend ? palette.green : palette.neutralSoft,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <MaterialCommunityIcons name="arrow-up" size={20} color={canSend ? palette.onGreen : palette.muted} />
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

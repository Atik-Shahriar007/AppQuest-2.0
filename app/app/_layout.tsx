import "@/global.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Redirect, Stack, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { Appearance, Platform, View } from "react-native";
import { useFonts } from "expo-font";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  NotoSansBengali_400Regular,
  NotoSansBengali_500Medium,
  NotoSansBengali_600SemiBold,
  NotoSansBengali_700Bold,
} from "@expo-google-fonts/noto-sans-bengali";
import { Fraunces_600SemiBold, Fraunces_700Bold } from "@expo-google-fonts/fraunces";
import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import "@/lib/_core/nativewind-pressable";
import { ThemeProvider } from "@/lib/theme-provider";
import {
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
import type { EdgeInsets, Rect } from "react-native-safe-area-context";
import { trpc, createTRPCClient } from "@/lib/trpc";
import { AuthProvider } from "@/lib/auth";
import { ServerSync } from "@/lib/server-sync";
import { CommunitySync } from "@/lib/community-sync";
import { NutriScanProvider, useNutriScan } from "@/lib/nutriscan-state";
import { usePalette } from "@/components/nutriscan-ui";
import { BootSplash } from "@/components/boot-splash";

const DEFAULT_WEB_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };
const DEFAULT_WEB_FRAME: Rect = { x: 0, y: 0, width: 0, height: 0 };

export const unstable_settings = { anchor: "(tabs)" };

/**
 * The splash is a brand moment, so it is held just long enough for its entrance
 * to read (and for the pre-rendered HTML to hand over to the running app). It
 * never waits for anything else: navigation happens as soon as both this and
 * on-device hydration are done.
 */
const MIN_SPLASH_MS = 650;

/**
 * The app's appearance lives in NutriScan state (persisted), not in the OS scheme.
 * Push it outwards so native chrome, the document theme and CSS variables agree.
 */
function AppearanceSync() {
  const { appearance } = useNutriScan();
  useEffect(() => {
    Appearance.setColorScheme?.(appearance);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = appearance;
      document.documentElement.classList.toggle("dark", appearance === "dark");
      document.documentElement.style.colorScheme = appearance;
    }
  }, [appearance]);
  return null;
}

function AppNavigator() {
  const { appearance, language, ready, hasCompletedOnboarding } =
    useNutriScan();
  const colors = usePalette();
  const segments = useSegments();
  const [splashHeld, setSplashHeld] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSplashHeld(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!ready || !splashHeld) {
    return <BootSplash language={language} />;
  }
  const inOnboarding = segments[0] === "onboarding";
  if (!hasCompletedOnboarding && !inOnboarding) {
    return <Redirect href="/onboarding" />;
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="scan" options={{ presentation: "modal" }} />
        <Stack.Screen name="compare" options={{ presentation: "card" }} />
        <Stack.Screen name="product/[id]" options={{ presentation: "card" }} />
        <Stack.Screen
          name="ingredient/[id]"
          options={{ presentation: "card" }}
        />
        <Stack.Screen name="account/health-profile" />
        <Stack.Screen name="account/nutrition-goals" />
        <Stack.Screen name="account/preferences" />
        <Stack.Screen name="account/premium" />
        <Stack.Screen name="account/expiry-reminders" />
        <Stack.Screen name="account/tips" />
        <Stack.Screen name="account/settings" />
      </Stack>
      <StatusBar style={appearance === "dark" ? "light" : "dark"} />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    ...MaterialCommunityIcons.font,
    NotoSansBengali_400Regular,
    NotoSansBengali_500Medium,
    NotoSansBengali_600SemiBold,
    NotoSansBengali_700Bold,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  const initialInsets = initialWindowMetrics?.insets ?? DEFAULT_WEB_INSETS;
  const initialFrame = initialWindowMetrics?.frame ?? DEFAULT_WEB_FRAME;
  const [insets] = useState<EdgeInsets>(initialInsets);
  const [frame] = useState<Rect>(initialFrame);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
      }),
  );
  const [trpcClient] = useState(() => createTRPCClient());
  const providerInitialMetrics = useMemo(() => {
    const metrics = initialWindowMetrics ?? {
      insets: initialInsets,
      frame: initialFrame,
    };
    return {
      ...metrics,
      insets: {
        ...metrics.insets,
        top: Math.max(metrics.insets.top, 16),
        bottom: Math.max(metrics.insets.bottom, 12),
      },
    };
  }, [initialInsets, initialFrame]);

  if (!fontsLoaded) return null;
  const content = (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          <NutriScanProvider>
            <AppearanceSync />
            <AuthProvider>
              <ServerSync />
              <CommunitySync />
              <AppNavigator />
            </AuthProvider>
          </NutriScanProvider>
        </QueryClientProvider>
      </trpc.Provider>
    </GestureHandlerRootView>
  );
  if (Platform.OS === "web") {
    return (
      <ThemeProvider>
        <SafeAreaProvider initialMetrics={providerInitialMetrics}>
          <SafeAreaFrameContext.Provider value={frame}>
            <SafeAreaInsetsContext.Provider value={insets}>
              {content}
            </SafeAreaInsetsContext.Provider>
          </SafeAreaFrameContext.Provider>
        </SafeAreaProvider>
      </ThemeProvider>
    );
  }
  return (
    <ThemeProvider>
      <SafeAreaProvider initialMetrics={providerInitialMetrics}>
        {content}
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

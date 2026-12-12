import { Tabs, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HapticTab } from "@/components/haptic-tab";
import { NouriTabIcon } from "@/components/ui/nouri-icon";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Platform, Pressable } from "react-native";
import { useNutriScan } from "@/lib/nutriscan-state";
import { t } from "@/lib/nutriscan-data";
import { GradientPanel, fontFamily, useElevation, useGradients, usePalette } from "@/components/nutriscan-ui";
import { RADIUS } from "@/lib/design/tokens";

export default function TabLayout() {
  const router = useRouter();
  const { language } = useNutriScan();
  const palette = usePalette();
  const gradients = useGradients();
  const shadow = useElevation();
  const insets = useSafeAreaInsets();
  const bottomPadding = Platform.OS === "web" ? 10 : Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarActiveTintColor: palette.green,
        tabBarInactiveTintColor: palette.muted,
        tabBarLabelStyle: {
          fontFamily: fontFamily(language, "semibold"),
          fontSize: 10.5,
          marginTop: 3,
        },
        tabBarStyle: {
          paddingTop: 8,
          paddingBottom: bottomPadding,
          height: 66 + bottomPadding,
          backgroundColor: palette.card,
          borderTopColor: palette.line,
          borderTopWidth: 1,
          ...shadow.raised,
        },
        tabBarItemStyle: { borderRadius: RADIUS.md },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t(language, "home"),
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? "home-variant" : "home-variant-outline"}
              size={22}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: t(language, "discover"),
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? "compass" : "compass-outline"}
              size={22}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="scan-tab"
        options={{
          title: "",
          tabBarLabel: () => null,
          tabBarButton: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(language, "scan")}
              onPress={() => router.push("/scan")}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                marginTop: -18,
                opacity: pressed ? 0.9 : 1,
                transform: [{ scale: pressed ? 0.94 : 1 }],
              })}
            >
              <GradientPanel
                colors={gradients.hero}
                radius={RADIUS.pill}
                style={{
                  width: 58,
                  height: 58,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 3,
                  borderColor: palette.card,
                  ...shadow.floating,
                }}
              >
                <MaterialCommunityIcons name="barcode-scan" size={26} color="#F8FBF9" />
              </GradientPanel>
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen
        name="nouri"
        options={{
          title: t(language, "nouri"),
          tabBarIcon: ({ color, focused }) => (
            <NouriTabIcon color={color} focused={focused} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t(language, "profile"),
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? "account-circle" : "account-circle-outline"}
              size={22}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen name="community" options={{ href: null }} />
      <Tabs.Screen name="contribute" options={{ href: null }} />
      <Tabs.Screen name="history" options={{ href: null }} />
      <Tabs.Screen name="more" options={{ href: null }} />
      <Tabs.Screen name="support" options={{ href: null }} />
      <Tabs.Screen name="nutrifacts" options={{ href: null }} />
    </Tabs>
  );
}

import React, { useEffect, useState } from "react";
import { Animated, Easing, Image as RNImage, StyleSheet, View } from "react-native";
import Svg, { Image as SvgImage } from "react-native-svg";

import type { Language } from "@/lib/nutriscan-data";
import { RADIUS } from "@/lib/design/tokens";

import { AppText, Glow, GradientPanel, useElevation, useGradients, usePalette } from "./ui/base";

/** The real logo asset (centred, uncropped mark) — never a placeholder. */
const splashLogo = require("../assets/images/splash-icon.png");
/**
 * A raster `Image` is not emitted by react-native-web's server renderer, which
 * left the pre-hydration paint with no logo. An SVG <image> *is* emitted, so the
 * logo is visible from the very first frame and survives without JS.
 *
 * The URI is resolved defensively: on web Metro hands back an asset object with
 * `uri`, while on native it is a numeric module id that only `resolveAssetSource`
 * can turn into a URI — and that helper does not exist in the web SSR bundle.
 */
const logoAsset = splashLogo as unknown as
  | string
  | { uri?: string }
  | number;
const splashLogoUri: string | undefined =
  typeof logoAsset === "string"
    ? logoAsset
    : (typeof logoAsset === "object" && logoAsset !== null && "uri" in logoAsset
        ? logoAsset.uri
        : typeof RNImage.resolveAssetSource === "function"
          ? RNImage.resolveAssetSource(logoAsset as number)?.uri
          : undefined);
const LOGO_INTRINSIC = 1024;

const TILE = 112;
const LOGO = 132; // slightly larger than the tile so its baked-in padding is cropped

/**
 * Boot splash. Shown only while on-device preferences hydrate.
 *
 * Animation uses the core `Animated` API on purpose: it must be reliable on the
 * very first mount of the app (Reanimated's shared values proved unreliable
 * there). Everything also starts *visible* and only moves/scales, so an app that
 * hydrates in one frame still shows a complete splash instead of a blank tint.
 */
export function BootSplash({ language }: { language: Language }) {
  const palette = usePalette();
  const gradients = useGradients();
  const shadow = useElevation();
  const en = language === "en";

  const [logoScale] = useState(() => new Animated.Value(0.93));
  const [logoShift] = useState(() => new Animated.Value(12));
  const [glowOpacity] = useState(() => new Animated.Value(0.35));
  const [textShift] = useState(() => new Animated.Value(9));
  const [dot1] = useState(() => new Animated.Value(0.25));
  const [dot2] = useState(() => new Animated.Value(0.25));
  const [dot3] = useState(() => new Animated.Value(0.25));

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    const entrance = Animated.parallel([
      Animated.timing(logoScale, { toValue: 1, duration: 520, easing: ease, useNativeDriver: true }),
      Animated.timing(logoShift, { toValue: 0, duration: 520, easing: ease, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(90),
        Animated.timing(glowOpacity, { toValue: 1, duration: 600, easing: ease, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(120),
        Animated.timing(textShift, { toValue: 0, duration: 440, easing: ease, useNativeDriver: true }),
      ]),
    ]);

    // JS driver on purpose: looped opacity does not tick under the native driver on web.
    const pulse = (value: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(value, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
          Animated.timing(value, { toValue: 0.25, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        ]),
      );

    entrance.start();
    const loops = [pulse(dot1, 0), pulse(dot2, 160), pulse(dot3, 320)];
    loops.forEach((loop) => loop.start());

    return () => {
      entrance.stop();
      loops.forEach((loop) => loop.stop());
    };
    // Intentionally once per mount: the splash is short-lived.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <GradientPanel colors={gradients.splash} direction="vertical" style={styles.fill}>
      <Animated.View style={[styles.glowWrap, { opacity: glowOpacity }]} pointerEvents="none">
        <Glow color={palette.splashGlow} size={360} />
      </Animated.View>

      <Animated.View style={{ transform: [{ translateY: logoShift }, { scale: logoScale }] }}>
        <View
          style={[
            styles.tile,
            { backgroundColor: "#FFFFFF", borderColor: palette.line, ...shadow.floating },
          ]}
        >
          <Svg width={LOGO} height={LOGO} viewBox={`0 0 ${LOGO_INTRINSIC} ${LOGO_INTRINSIC}`}>
            {splashLogoUri ? (
              <SvgImage
                href={{ uri: splashLogoUri }}
                width={LOGO_INTRINSIC}
                height={LOGO_INTRINSIC}
                preserveAspectRatio="xMidYMid meet"
              />
            ) : (
              <RNImage source={splashLogo} resizeMode="contain" style={styles.logo} />
            )}
          </Svg>
        </View>
      </Animated.View>

      <Animated.View style={[styles.copy, { transform: [{ translateY: textShift }] }]}>
        <AppText display weight="bold" style={[styles.brand, { color: palette.splashInk }]}>
          {en ? "NutriScan" : "নিউট্রিস্ক্যান"}
        </AppText>
        <AppText style={[styles.sub, { color: palette.splashMuted }]}>
          {en ? "Preparing your shelf…" : "আপনার শেলফ প্রস্তুত হচ্ছে…"}
        </AppText>
      </Animated.View>

      <Animated.View style={styles.dots} accessibilityLabel={en ? "Loading" : "লোড হচ্ছে"}>
        <Animated.View style={[styles.dot, { backgroundColor: palette.green, opacity: dot1 }]} />
        <Animated.View style={[styles.dot, { backgroundColor: palette.green, opacity: dot2 }]} />
        <Animated.View style={[styles.dot, { backgroundColor: palette.green, opacity: dot3 }]} />
      </Animated.View>
    </GradientPanel>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  glowWrap: { position: "absolute", top: "26%", alignItems: "center", justifyContent: "center" },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 34,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: { width: LOGO, height: LOGO },
  copy: { alignItems: "center", gap: 7, marginTop: 22 },
  brand: { fontSize: 36, lineHeight: 42, letterSpacing: -0.9, textAlign: "center" },
  sub: { fontSize: 13.5, lineHeight: 20, textAlign: "center" },
  dots: { flexDirection: "row", gap: 7, marginTop: 20, height: 8, alignItems: "center" },
  dot: { width: 7, height: 7, borderRadius: RADIUS.pill },
});

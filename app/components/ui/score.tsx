import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";

import { useNutriScan } from "@/lib/nutriscan-state";
import { RADIUS, scoreTone } from "@/lib/design/tokens";

import { AppText, scoreFamily, useGradients, usePalette } from "./base";

/* ------------------------------------------------------------------ */
/* Score ring                                                          */
/* ------------------------------------------------------------------ */

/**
 * Large, gradient-stroked score visualisation. The band colour comes from the score
 * itself so every screen agrees on what "good" looks like.
 */
export function ScoreRing({
  score,
  size = 104,
  showLabel = false,
}: {
  score: number;
  size?: number;
  showLabel?: boolean;
}) {
  const colors = usePalette();
  const gradients = useGradients();
  const { language } = useNutriScan();

  const tone = scoreTone(score);
  const stops =
    tone === "green" ? gradients.ring : tone === "amber" ? gradients.ringMid : gradients.ringLow;
  const ink = tone === "green" ? colors.green : tone === "amber" ? colors.amberInk : colors.clayInk;
  const halo = tone === "green" ? colors.greenSoft : tone === "amber" ? colors.amberSoft : colors.claySoft;

  const stroke = Math.max(7, Math.round(size * 0.075));
  const radius = (size - stroke) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const gradientId = `ring-${tone}-${Math.round(score)}-${size}`;

  const label =
    score >= 80
      ? language === "en"
        ? "Excellent"
        : "চমৎকার"
      : score >= 60
        ? language === "en"
          ? "Good"
          : "ভালো"
        : score >= 40
          ? language === "en"
            ? "Moderate"
            : "মাঝারি"
          : language === "en"
            ? "Low"
            : "কম";

  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: halo,
          alignItems: "center",
          justifyContent: "center",
        }}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${Math.round(score)} / 100, ${label}`}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(score) }}
      >
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={stops[0]} />
              <Stop offset="1" stopColor={stops[1]} />
            </LinearGradient>
          </Defs>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={colors.card}
            strokeOpacity={0.9}
            strokeWidth={stroke}
            fill="none"
          />
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={`url(#${gradientId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - pct)}
            fill="none"
            transform={`rotate(-90 ${center} ${center})`}
          />
        </Svg>
        <View style={{ alignItems: "center", gap: 1 }}>
          <AppText
            style={{
              color: ink,
              fontFamily: scoreFamily("heavy"),
              fontSize: Math.round(size * 0.31),
              lineHeight: Math.round(size * 0.34),
              letterSpacing: -1.6,
              fontVariant: ["tabular-nums"],
            }}
          >
            {Math.round(score)}
          </AppText>
          <AppText
            weight="medium"
            style={{
              color: colors.muted,
              fontSize: 10.5,
              lineHeight: 13,
              fontVariant: ["tabular-nums"],
            }}
          >
            /100
          </AppText>
        </View>
      </View>
      {showLabel ? (
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: RADIUS.pill,
            backgroundColor: halo,
          }}
        >
          <AppText weight="semibold" style={{ color: ink, fontSize: 11.5, lineHeight: 15 }}>
            {label}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Meter                                                               */
/* ------------------------------------------------------------------ */

export function Meter({
  label,
  value,
  max = 100,
  suffix,
  tone,
  caption,
}: {
  label: string;
  value: number;
  max?: number;
  suffix?: string;
  tone?: "green" | "amber" | "clay";
  caption?: string;
}) {
  const colors = usePalette();
  const gradients = useGradients();
  const resolve = tone ?? (max === 100 ? scoreTone(value) : "green");
  const stops =
    resolve === "green" ? gradients.ring : resolve === "amber" ? gradients.ringMid : gradients.ringLow;
  const ink =
    resolve === "green" ? colors.green : resolve === "amber" ? colors.amberInk : colors.clayInk;
  const pct = Math.max(0, Math.min(1, max <= 0 ? 0 : value / max));

  return (
    <View style={{ gap: 7 }} accessible accessibilityLabel={`${label}: ${value}${suffix ?? ""}`}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
        <AppText weight="semibold" style={{ flex: 1, fontSize: 13, lineHeight: 18 }} numberOfLines={1}>
          {label}
        </AppText>
        <AppText
          weight="bold"
          style={{ color: ink, fontSize: 13, lineHeight: 18, fontVariant: ["tabular-nums"] }}
        >
          {value}
          {suffix ?? ""}
        </AppText>
      </View>
      <View style={{ height: 7, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: "hidden" }}>
        <View
          style={{
            width: `${pct * 100}%`,
            height: "100%",
            borderRadius: 4,
            backgroundColor: stops[0],
          }}
        />
      </View>
      {caption ? (
        <AppText style={{ color: colors.muted, fontSize: 11.5, lineHeight: 15 }}>{caption}</AppText>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Factor row (why the score moved)                                    */
/* ------------------------------------------------------------------ */

export function FactorRow({
  label,
  detail,
  weight,
  tone = "clay",
}: {
  label: string;
  detail?: string;
  weight: number;
  tone?: "green" | "amber" | "clay";
}) {
  const colors = usePalette();
  const ink =
    tone === "green" ? colors.green : tone === "amber" ? colors.amberInk : colors.clayInk;
  const fill = tone === "green" ? colors.greenSoft : tone === "amber" ? colors.amberSoft : colors.claySoft;
  const bars = Math.max(1, Math.min(5, Math.round(weight * 5)));

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <AppText weight="semibold" style={{ fontSize: 13, lineHeight: 18 }}>
          {label}
        </AppText>
        {detail ? (
          <AppText style={{ color: colors.muted, fontSize: 11.5, lineHeight: 16 }} numberOfLines={2}>
            {detail}
          </AppText>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: 3 }}>
        {Array.from({ length: 5 }).map((_, index) => (
          <View
            key={index}
            style={{
              width: 4,
              height: 14,
              borderRadius: 2,
              backgroundColor: index < bars ? ink : fill,
            }}
          />
        ))}
      </View>
    </View>
  );
}

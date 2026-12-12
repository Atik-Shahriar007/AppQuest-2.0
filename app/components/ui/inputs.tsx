import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RADIUS, TYPE } from "@/lib/design/tokens";

import { AppText, IconName, useElevation, usePalette } from "./base";

/* ------------------------------------------------------------------ */
/* Field                                                               */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  helper,
  error,
  icon,
  right,
  style,
  inputStyle,
  ...props
}: TextInputProps & {
  label?: string;
  helper?: string;
  error?: string | null;
  icon?: IconName;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  inputStyle?: TextInputProps["style"];
}) {
  const colors = usePalette();
  const shadow = useElevation();
  const [focused, setFocused] = useState(false);
  const invalid = Boolean(error);

  return (
    <View style={[{ gap: 7 }, style]}>
      {label ? (
        <AppText weight="semibold" style={{ color: colors.inkSoft, fontSize: 12.5, lineHeight: 17 }}>
          {label}
        </AppText>
      ) : null}
      <View
        style={[
          styles.fieldShell,
          {
            backgroundColor: colors.card,
            borderColor: invalid ? colors.clay : focused ? colors.green : colors.lineStrong,
            ...shadow.subtle,
          },
        ]}
      >
        {icon ? (
          <MaterialCommunityIcons name={icon} size={18} color={focused ? colors.green : colors.muted} />
        ) : null}
        <TextInput
          {...props}
          onFocus={(event) => {
            setFocused(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
          placeholderTextColor={colors.muted}
          style={[
            {
              flex: 1,
              color: colors.ink,
              fontFamily: "NotoSansBengali_400Regular",
              fontSize: TYPE.body.fontSize,
              lineHeight: TYPE.body.lineHeight,
              paddingVertical: 0,
            },
            inputStyle,
          ]}
        />
        {right}
      </View>
      {error ? (
        <AppText style={{ color: colors.clayInk, fontSize: 12, lineHeight: 16 }}>{error}</AppText>
      ) : helper ? (
        <AppText style={{ color: colors.muted, fontSize: 12, lineHeight: 16 }}>{helper}</AppText>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Skeleton                                                            */
/* ------------------------------------------------------------------ */

export function Skeleton({
  width = "100%",
  height = 14,
  radius = 7,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: colors.surfaceAlt },
        animated,
        style,
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Sticky bottom action                                                */
/* ------------------------------------------------------------------ */

export function BottomAction({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = usePalette();
  const shadow = useElevation();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderTopWidth: StyleSheet.hairlineWidth * 2,
          borderTopColor: colors.line,
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom, 12),
          gap: 10,
          ...shadow.raised,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Sheet                                                               */
/* ------------------------------------------------------------------ */

export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const colors = usePalette();
  const shadow = useElevation();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        style={[styles.scrim, { backgroundColor: colors.scrim }]}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
      >
        <View
          style={[
            {
              backgroundColor: colors.card,
              borderTopLeftRadius: RADIUS.xxl,
              borderTopRightRadius: RADIUS.xxl,
              borderWidth: 1,
              borderColor: colors.line,
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: Math.max(insets.bottom, 16),
              gap: 14,
              maxHeight: "88%",
              ...shadow.floating,
            },
          ]}
        >
          <View
            style={{
              alignSelf: "center",
              width: 44,
              height: 5,
              borderRadius: 3,
              backgroundColor: colors.lineStrong,
              marginBottom: 4,
            }}
          />
          {title ? (
            <View style={{ gap: 4 }}>
              <AppText display weight="semibold" style={{ fontSize: 21, lineHeight: 28 }}>
                {title}
              </AppText>
              {subtitle ? (
                <AppText style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>{subtitle}</AppText>
              ) : null}
            </View>
          ) : null}
          {children}
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fieldShell: {
    minHeight: 52,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  scrim: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
});

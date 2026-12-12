import { useMemo } from "react";
import { StyleSheet } from "react-native";

import { RADIUS } from "@/lib/design/tokens";
import { useElevation, usePalette } from "./ui/base";

/**
 * Shared UI kit — Premium Wellness.
 *
 * This file is the public surface every screen imports from. The implementation is
 * split across `components/ui/*` so the primitives stay reviewable, but the import
 * path (`@/components/nutriscan-ui`) and the exported API are unchanged.
 */

export {
  AppText,
  Card,
  Divider,
  Glow,
  GradientPanel,
  IconTile,
  Pill,
  Screen,
  StatTile,
  displayFamily,
  fontFamily,
  scoreFamily,
  toneColors,
  useElevation,
  useGradients,
  usePalette,
  useScheme,
  type CardVariant,
  type IconName,
  type Palette,
} from "./ui/base";

export { PageHeader, SectionHeading } from "./ui/header";

export {
  ChipSelect,
  DemoNotice,
  EmptyState,
  GhostButton,
  ListRow,
  PremiumBadge,
  PrimaryButton,
  ProductRow,
  ScoreChip,
  SecondaryButton,
  TabSwitcher,
  ToggleCard,
} from "./ui/controls";

export { FactorRow, Meter, ScoreRing } from "./ui/score";

export { BottomAction, Field, Sheet, Skeleton } from "./ui/inputs";

/**
 * Legacy helper kept for compatibility. Prefer `usePalette()` so a screen only
 * declares the styles it actually uses.
 */
export function useUiStyles() {
  const colors = usePalette();
  const shadow = useElevation();
  return useMemo(
    () =>
      StyleSheet.create({
        card: { borderRadius: RADIUS.xl, backgroundColor: colors.card, padding: 16, gap: 12, ...shadow.card },
        row: { flexDirection: "row", alignItems: "center", gap: 12 },
      }),
    [colors, shadow],
  );
}

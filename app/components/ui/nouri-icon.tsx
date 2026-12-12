import React from "react";
import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";

/**
 * Nouri tab icon: a speech bubble with two sparkles inside.
 *
 * The tab bar passes only a tint colour, so the mark is built from a single
 * colour exactly like the MaterialCommunityIcons it replaces:
 *   - active  → solid bubble with the sparkles punched out (even-odd fill)
 *   - inactive→ outline bubble with solid sparkles
 * Same 24×24 grid and optical weight as the neighbouring icons, so spacing,
 * size and active/inactive behaviour stay untouched.
 */

/** Speech bubble (rounded body + soft bottom-left tail), drawn clockwise. */
const BUBBLE =
  "M7.4 3.6H16.6A4 4 0 0 1 20.6 7.6V12.6A4 4 0 0 1 16.6 16.6H10.8L7.9 19.9L7.1 16.6A4 4 0 0 1 3.4 12.6V7.6A4 4 0 0 1 7.4 3.6Z";

/** Four-point sparkle with concave sides: `M cx,cy-r Q cx,cy …`. */
const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`;

const SPARK_MAIN = sparkle(11.4, 10.0, 4.2);
const SPARK_SMALL = sparkle(16.7, 6.4, 1.75);

export function NouriTabIcon({
  color,
  focused,
  size = 22,
}: {
  color: ColorValue;
  focused: boolean;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {focused ? (
        <Path
          d={`${BUBBLE}${SPARK_MAIN}${SPARK_SMALL}`}
          fill={color}
          fillRule="evenodd"
        />
      ) : (
        <>
          <Path
            d={BUBBLE}
            fill="none"
            stroke={color}
            strokeWidth={1.9}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <Path d={SPARK_MAIN} fill={color} />
          <Path d={SPARK_SMALL} fill={color} />
        </>
      )}
    </Svg>
  );
}

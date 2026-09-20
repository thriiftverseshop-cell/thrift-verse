import { Typography } from "@/components/ui/Typography/Typography";
import type { TypographyVariation } from "@/components/ui/Typography/Typography.types";
import { colors } from "@/constants/tokens";
import React from "react";
import { StyleProp, TextStyle, View, ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

/**
 * A word (or few words) with the brand's hand-drawn underline swash beneath it
 * — the "worth wearing" treatment from the Flow 00 mocks.
 *
 * The swash is an SVG stroke, not a border: a shallow curved path with round
 * caps, stretched to the exact width of the text above it, so it works at any
 * font size and any word length.
 *
 *   <Typography variation="display">Discover things</Typography>
 *   <AccentUnderline>worth wearing</AccentUnderline>
 *
 * Renders inline-sized (self-start): place it in a row with siblings — e.g. a
 * trailing "." in ink — and it hugs its own text.
 */

interface AccentUnderlineProps {
  children: React.ReactNode;
  /** Type step for the text. Defaults to the display headline. */
  variation?: TypographyVariation;
  /** Text color class. Defaults to caramel — the text-safe accent. */
  className?: string;
  /** Swash color. Defaults to amber (a fill, so the accent rule holds). */
  strokeColor?: string;
  /** Swash thickness in px. Scales with the type step you choose. */
  strokeWidth?: number;
  /** Merged onto the text last — for one-off scale overrides (welcome hero). */
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
}

export function AccentUnderline({
  children,
  variation = "display",
  className = "text-caramel",
  strokeColor = colors.amber,
  strokeWidth = 2.5,
  textStyle,
  style,
}: AccentUnderlineProps) {
  const svgHeight = strokeWidth * 3.2;

  return (
    <View className="self-start" style={style}>
      <Typography variation={variation} className={className} style={textStyle}>
        {children}
      </Typography>
      {/* Stretches horizontally with the text; non-scaling stroke keeps the
          line weight true while the curve widens. */}

      <Svg
        width="100%"
        height={svgHeight}
        viewBox="0 0 200 12"
        preserveAspectRatio="none"
        style={{ marginTop: -strokeWidth * 0.4 }}
      >
        <Path
          d="M 4 8 Q 100 -3 196 8.5"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
      </Svg>
    </View>
  );
}

import { Typography } from "@/components/ui/Typography/Typography";
import React from "react";
import { StyleProp, View, ViewStyle } from "react-native";

/**
 * The "thriftverse" wordmark — "thrift" in ink, "verse" in amber, always
 * Plus Jakarta Sans extrabold. One component so every screen renders the brand
 * identically; change it here and it changes everywhere.
 *
 * Sizes:
 *   sm 17  · compact headers, footers
 *   md 20  · screen headers (default)
 *   lg 24  · hero / welcome moments
 */
export type WordmarkSize = "sm" | "md" | "lg";

const SIZES: Record<WordmarkSize, { fontSize: number; lineHeight: number }> = {
  sm: { fontSize: 17, lineHeight: 22 },
  md: { fontSize: 20, lineHeight: 26 },
  lg: { fontSize: 24, lineHeight: 30 },
};

interface WordmarkProps {
  size?: WordmarkSize;
  /** Row alignment within the parent. Defaults to centred. */
  align?: "center" | "start";
  style?: StyleProp<ViewStyle>;
}

export function Wordmark({
  size = "md",
  align = "center",
  style,
}: WordmarkProps) {
  const type = SIZES[size];

  return (
    <View
      accessibilityRole="header"
      accessibilityLabel="thriftverse"
      className={`flex-row ${align === "center" ? "justify-center" : "justify-start"}`}
      style={style}
    >
      <Typography
        variation="h2"
        className="text-ink font-sans-extrabold"
        style={type}
        allowFontScaling={false}
      >
        thrift
      </Typography>
      <Typography
        variation="h2"
        className="text-brand-amber font-sans-extrabold"
        style={type}
        allowFontScaling={false}
      >
        verse
      </Typography>
    </View>
  );
}

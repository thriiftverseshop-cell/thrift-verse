import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { CopyChipProps } from "./CopyChip.types";

/**
 * A caps label over a value you can copy — tracking IDs, a closet's link.
 * Tapping copies and says "Copied" for a moment. Styling lives on the inner
 * View: NativeWind drops a Pressable style function.
 */
export function CopyChip({ label, value, copyValue, onCopied, style, variant = "chip" }: CopyChipProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await Clipboard.setStringAsync(copyValue ?? value);
    Haptics.selectionAsync().catch(() => {});
    setCopied(true);
    onCopied?.();
    setTimeout(() => setCopied(false), 1500);
  };

  if (variant === "inline") {
    return (
      <Pressable onPress={copy} style={style} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${label} ${value}, copy`}>
        {({ pressed }) => (
          <View style={[styles.inline, pressed && styles.inlinePressed]}>
            <LineIcon name="globe" size={14} color={colors.caramel} strokeWidth={2} />
            {/* label = 13/18 */}
            <Typography variation="label" style={styles.inlineValue} numberOfLines={1}>
              {copied ? "Link copied" : value}
            </Typography>
            <LineIcon name={copied ? "check" : "copy"} size={14} color={copied ? colors.success : colors.inkFaint} strokeWidth={2} />
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable onPress={copy} style={style} accessibilityRole="button" accessibilityLabel={`${label} ${value}, copy`}>
      {({ pressed }) => (
        <View style={[styles.chip, pressed && styles.pressed]}>
          {/* overline = 11/14 caps · h4 = 16/22 */}
          <Typography variation="overline" style={styles.label}>
            {copied ? "Copied" : label}
          </Typography>
          <View style={styles.valueRow}>
            <Typography variation="h4" style={styles.value} numberOfLines={1}>
              {value}
            </Typography>
            <LineIcon name={copied ? "check" : "copy"} size={iconSizes.sm} color={copied ? colors.success : colors.inkFaint} strokeWidth={2} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { gap: 2, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.img, backgroundColor: colors.canvas },
  pressed: { backgroundColor: colors.canvasSunk },
  label: { color: colors.inkFaint },
  valueRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  value: { flexShrink: 1, fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  inline: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start" },
  inlinePressed: { opacity: 0.6 },
  inlineValue: { flexShrink: 1, fontFamily: fonts.semibold, color: colors.caramel },
});

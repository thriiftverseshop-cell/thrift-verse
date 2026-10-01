import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { MetricTileProps } from "./MetricTile.types";

const VALUE_COLOR = {
  default: colors.ink,
  success: colors.successText,
  warning: colors.warningText,
  error: colors.errorText,
} as const;

/**
 * One dashboard number on a canvas tile — caps label, the figure, a quiet hint.
 * Sits in rows of two or three (Earnings, Performance); each tile takes an
 * equal share. Styling lives on the inner View: NativeWind drops a Pressable
 * style function.
 */
export function MetricTile({ label, value, hint, tone = "default", onPress }: MetricTileProps) {
  const body = (pressed: boolean) => (
    <View style={[styles.tile, pressed && styles.pressed]}>
      {/* overline = 11/14 caps · h2 = 20/26 · caption = 12/16 */}
      <Typography variation="overline" style={styles.label} numberOfLines={1}>
        {label}
      </Typography>
      <Typography variation="h2" style={[styles.value, { color: VALUE_COLOR[tone] }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Typography>
      {hint ? (
        <Typography variation="caption" style={styles.hint} numberOfLines={1}>
          {hint}
        </Typography>
      ) : null}
    </View>
  );
  const spoken = [label, value, hint].filter(Boolean).join(", ");

  if (!onPress) {
    return (
      <View style={styles.cell} accessible accessibilityLabel={spoken}>
        {body(false)}
      </View>
    );
  }

  return (
    <Pressable style={styles.cell} onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken}>
      {({ pressed }) => body(pressed)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1 },
  tile: { gap: 2, paddingHorizontal: 14, paddingVertical: 14, borderRadius: radius.card, backgroundColor: colors.canvas },
  pressed: { backgroundColor: colors.canvasSunk },
  label: { color: colors.inkFaint },
  value: { marginTop: 4, fontFamily: fonts.extrabold, fontVariant: ["tabular-nums"] },
  hint: { color: colors.inkFaint },
});

import { Typography } from "@/components/ui/Typography";
import { alpha, colors, controlHeights, fonts, radius, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { CalloutCardProps } from "./CalloutCard.types";

/**
 * Tan card with a title, a supporting line and a small ink button — the
 * Settings "Start a Store" rung of the seller ladder. The whole card is the
 * tap target. Styling lives on the inner View: NativeWind drops a Pressable
 * style function.
 */
export function CalloutCard({ title, description, actionLabel, onPress, style }: CalloutCardProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${description}. ${actionLabel}`}>
      {({ pressed }) => (
        <View style={[styles.card, style, pressed && styles.pressed]}>
          <View style={styles.copy}>
            {/* h4 = 16/22 · label = 13/18 */}
            <Typography variation="h4" style={styles.title}>
              {title}
            </Typography>
            <Typography variation="label" style={styles.description}>
              {description}
            </Typography>
          </View>
          <View style={styles.button}>
            <Typography variation="label" style={styles.buttonText} numberOfLines={1}>
              {actionLabel}
            </Typography>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: spacing.gutter,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 0.3),
    backgroundColor: colors.tanWash,
  },
  pressed: { opacity: 0.9 },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.extrabold, color: colors.ink },
  description: { fontFamily: fonts.medium, color: colors.inkSoft },
  button: {
    height: controlHeights.dense,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
  },
  buttonText: { fontFamily: fonts.bold, color: colors.white },
});

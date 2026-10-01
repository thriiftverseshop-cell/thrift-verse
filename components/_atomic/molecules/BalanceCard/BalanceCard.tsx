import { Typography } from "@/components/ui/Typography";
import { alpha, colors, controlHeights, fonts, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { BalanceCardProps } from "./BalanceCard.types";

/**
 * The money a seller can take out, with the button that takes it out — the top
 * of Earnings. The note says where it goes, or links to what's missing.
 * Styling lives on inner Views: NativeWind drops a Pressable style function.
 */
export function BalanceCard({ label, amount, note, onPressNote, actionLabel, onAction, disabled, caption }: BalanceCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.copy} accessible accessibilityLabel={`${label}, ${amount}`}>
          {/* overline = 11/14 caps · display = 36/42 */}
          <Typography variation="overline" style={styles.label}>
            {label}
          </Typography>
          <Typography variation="display" style={styles.amount} numberOfLines={1} adjustsFontSizeToFit selectable>
            {amount}
          </Typography>
        </View>

        <Pressable
          onPress={onAction}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          accessibilityState={{ disabled: !!disabled }}
        >
          {({ pressed }) => (
            <View style={[styles.button, disabled && styles.buttonOff, pressed && styles.pressed]}>
              {/* button = 15/20 */}
              <Typography variation="button" style={styles.buttonText}>
                {actionLabel}
              </Typography>
            </View>
          )}
        </Pressable>
      </View>

      {onPressNote ? (
        <Pressable onPress={onPressNote} hitSlop={8} accessibilityRole="link">
          {/* label = 13/18 */}
          <Typography variation="label" style={styles.noteLink}>
            {note}
          </Typography>
        </Pressable>
      ) : (
        <Typography variation="label" style={styles.note}>
          {note}
        </Typography>
      )}
      {caption ? (
        <Typography variation="caption" style={styles.caption}>
          {caption}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
    padding: 18,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 0.3),
    backgroundColor: colors.tanWash,
  },
  top: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  copy: { flex: 1, gap: 2 },
  label: { color: colors.caramel },
  amount: { color: colors.ink, fontVariant: ["tabular-nums"] },
  button: {
    height: controlHeights.small,
    justifyContent: "center",
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
  },
  buttonOff: { backgroundColor: alpha(colors.ink, 0.3) },
  pressed: { opacity: 0.9 },
  buttonText: { color: colors.white },
  note: { fontFamily: fonts.medium, color: colors.inkSoft },
  noteLink: { fontFamily: fonts.bold, color: colors.caramel },
  caption: { color: colors.inkSoft },
});

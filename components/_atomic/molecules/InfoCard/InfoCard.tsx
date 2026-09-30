import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { InfoCardProps } from "./InfoCard.types";

/**
 * Small bordered card with a caps label, an optional caramel action ("Edit")
 * and a short body — the review step's Shipping to / Delivery / Payment.
 */
export function InfoCard({ label, actionLabel, onAction, title, lines, style }: InfoCardProps) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.header}>
        {/* overline = 11/14 caps · label = 13/18 */}
        <Typography variation="overline" style={styles.label}>
          {label}
        </Typography>
        {actionLabel && onAction ? (
          <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${actionLabel} ${label}`}>
            <Typography variation="label" style={styles.action}>
              {actionLabel}
            </Typography>
          </Pressable>
        ) : null}
      </View>
      {/* h5 = 15/21 · caption = 12/16 */}
      <Typography variation="h5" style={styles.title}>
        {title}
      </Typography>
      {lines.filter(Boolean).map((line) => (
        <Typography key={line} variation="caption" style={styles.line}>
          {line}
        </Typography>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 3,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 3 },
  label: { color: colors.inkFaint },
  action: { fontFamily: fonts.extrabold, color: colors.caramel },
  title: { fontFamily: fonts.bold, color: colors.ink },
  line: { color: colors.inkSoft },
});

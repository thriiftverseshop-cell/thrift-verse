import { StatusBadge } from "@/components/_atomic/atoms";
import { ProgressSteps } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, shadows } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OrderStatusHeroProps } from "./OrderStatusHero.types";

/**
 * Top of an order: the status badge and order code, a plain-language headline
 * with one line of context, and the 4-step strip while the order is moving.
 */
export function OrderStatusHero({ headline, code, placedOn, steps }: OrderStatusHeroProps) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <StatusBadge label={headline.badge.label} tone={headline.badge.tone} />
        {/* label = 13/18 */}
        <Typography variation="label" style={styles.code} numberOfLines={1}>
          {code} · {placedOn}
        </Typography>
      </View>
      {/* h2 = 20/26 · body-sm = 15/21 */}
      <Typography variation="h2" style={styles.title} accessibilityRole="header">
        {headline.title}
      </Typography>
      <Typography variation="body-sm" style={styles.note}>
        {headline.note}
      </Typography>
      {headline.step !== null ? (
        <View style={styles.steps}>
          <ProgressSteps steps={steps} current={headline.step} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
    boxShadow: shadows.L1,
  },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  code: { flexShrink: 1, fontFamily: fonts.bold, color: colors.inkFaint },
  title: { marginTop: 12, fontFamily: fonts.extrabold, color: colors.ink },
  note: { marginTop: 4, color: colors.inkSoft },
  steps: { marginTop: 16 },
});

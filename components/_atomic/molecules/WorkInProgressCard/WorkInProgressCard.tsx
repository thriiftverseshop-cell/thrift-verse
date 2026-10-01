import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { WorkInProgressCardProps } from "./WorkInProgressCard.types";

/** Placeholder card for a section that is still being built. */
export function WorkInProgressCard({
  title,
  description,
  icon = "sliders",
  eyebrow = "In progress",
}: WorkInProgressCardProps) {
  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.disc}>
        <LineIcon name={icon} size={iconSizes.lg} color={colors.caramel} strokeWidth={1.9} />
      </View>
      <View style={styles.pill}>
        <Typography variation="overline" style={styles.eyebrow}>
          {eyebrow}
        </Typography>
      </View>
      {/* h3 = 17/24 · body-sm = 15/21 */}
      <Typography variation="h3" style={styles.title}>
        {title}
      </Typography>
      <Typography variation="body-sm" style={styles.description}>
        {description}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: 10,
    marginHorizontal: spacing.gutter,
    paddingVertical: spacing.section,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  disc: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.tanWash,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 0.3),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  pill: {
    backgroundColor: alpha(colors.amber, 0.16),
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  eyebrow: { color: colors.caramel },
  title: { fontFamily: fonts.extrabold, color: colors.ink, textAlign: "center" },
  description: { color: colors.inkSoft, textAlign: "center" },
});

import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { SectionHeaderProps } from "./SectionHeader.types";

/**
 * Section title (h3) with an optional "· detail" and a caramel action link on
 * the right. A tappable detail gets a chevron so it reads as changeable.
 */
export function SectionHeader({ title, detail, onPressDetail, actionLabel, onAction }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.titleRow}>
        <Typography variation="h3" style={styles.title} numberOfLines={1}>
          {title}
        </Typography>
        {detail ? (
          <Pressable
            onPress={onPressDetail}
            disabled={!onPressDetail}
            hitSlop={8}
            accessibilityRole={onPressDetail ? "button" : "text"}
            accessibilityLabel={onPressDetail ? `${detail}, change` : detail}
            style={styles.detail}
          >
            <Typography variation="h3" style={styles.title} numberOfLines={1}>
              {`· ${detail}`}
            </Typography>
            {onPressDetail ? (
              <LineIcon name="chevron-down" size={iconSizes.sm} color={colors.ink} strokeWidth={2.2} />
            ) : null}
          </Pressable>
        ) : null}
      </View>
      {actionLabel ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Typography variation="label" style={styles.action}>
            {actionLabel}
          </Typography>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.gutter,
  },
  titleRow: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  detail: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 3 },
  // h3 = 17/24, raised to extrabold · label = 13/18.
  title: { flexShrink: 1, fontFamily: fonts.extrabold, color: colors.ink },
  action: { fontFamily: fonts.bold, color: colors.caramel },
});

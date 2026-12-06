import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, spacing } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type { EmptyStateProps } from "./EmptyState.types";

/**
 * "Nothing here" message for an empty list or search. It centres its own
 * content; to centre it in the screen, place it in a flexGrow: 1 container
 * with justifyContent: "center".
 */
export function EmptyState({ title, description, icon = "search" }: EmptyStateProps) {
  useEffect(() => {
    track(Events.EMPTY_STATE_SEEN);
  }, []);

  return (
    <View style={styles.wrap}>
      <View style={styles.disc}>
        <LineIcon name={icon} size={iconSizes.lg} color={colors.inkFaint} />
      </View>
      {/* h3 = 17/24 · body-sm = 15/21 */}
      <Typography variation="h3" style={styles.title}>
        {title}
      </Typography>
      {description ? (
        <Typography variation="body-sm" style={styles.description}>
          {description}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    gap: 8,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.hero,
  },
  disc: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  title: { fontFamily: fonts.bold, color: colors.ink, textAlign: "center" },
  description: { color: colors.inkSoft, textAlign: "center" },
});

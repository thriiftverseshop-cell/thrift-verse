import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, spacing } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { EmptyStateProps } from "./EmptyState.types";

/**
 * "Nothing here" message for an empty list or search. It centres its own
 * content; to centre it in the screen, place it in a flexGrow: 1 container
 * with justifyContent: "center".
 */
export function EmptyState({ title, description, icon = "search", onAdd, addLabel = "Add" }: EmptyStateProps) {
  useEffect(() => {
    track(Events.EMPTY_STATE_SEEN);
  }, []);

  return (
    <View style={styles.wrap}>
      {onAdd ? (
        <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel={addLabel} hitSlop={8}>
          {({ pressed }) => (
            <View style={[styles.addDisc, pressed && styles.addPressed]}>
              <LineIcon name={icon} size={36} color={colors.caramel} strokeWidth={1.8} />
              <View style={styles.addBadge}>
                <LineIcon name="plus" size={iconSizes.sm} color={colors.white} strokeWidth={2.6} />
              </View>
            </View>
          )}
        </Pressable>
      ) : (
        <View style={styles.disc}>
          <LineIcon name={icon} size={iconSizes.lg} color={colors.inkFaint} />
        </View>
      )}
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
  addDisc: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.tanWash,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  addPressed: { opacity: 0.85 },
  addBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    // Caramel like the profile's "+ Sell" pill, so both read as one add action.
    backgroundColor: colors.caramel,
    borderWidth: 2.5,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: fonts.bold, color: colors.ink, textAlign: "center" },
  description: { color: colors.inkSoft, textAlign: "center" },
});

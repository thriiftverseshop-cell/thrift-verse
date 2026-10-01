import { Typography } from "@/components/ui/Typography";
import { alpha, colors, controlHeights, fonts, radius } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ProfileCompletionCardProps } from "./ProfileCompletionCard.types";

const BAR = 6;

/**
 * Tan card with the profile's completion — title and percent, a progress
 * bar, what's still missing, and a small ink button. Same family as
 * CalloutCard; the whole card is the tap target. Styling lives on the inner
 * View: NativeWind drops a Pressable style function.
 */
export function ProfileCompletionCard({
  title = "Complete your profile",
  description,
  progress,
  actionLabel = "Finish",
  onPress,
}: ProfileCompletionCardProps) {
  const clamped = Math.min(1, Math.max(0, progress));
  const percent = Math.floor(clamped * 100);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${percent}% done. ${description}`}
      accessibilityHint="Opens Edit profile"
    >
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <View style={styles.titleRow}>
            {/* h4 = 16/22 · label = 13/18 */}
            <Typography variation="h4" style={styles.title} numberOfLines={1}>
              {title}
            </Typography>
            <Typography variation="label" style={styles.percent}>
              {percent}%
            </Typography>
          </View>

          <View style={styles.track}>
            <View style={[styles.fill, { width: `${clamped * 100}%` }]} />
          </View>

          <View style={styles.footer}>
            <Typography variation="label" style={styles.description}>
              {description}
            </Typography>
            <View style={styles.button}>
              <Typography variation="label" style={styles.buttonText} numberOfLines={1}>
                {actionLabel}
              </Typography>
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: alpha(colors.amber, 0.3),
    backgroundColor: colors.tanWash,
  },
  pressed: { opacity: 0.9 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, fontFamily: fonts.extrabold, color: colors.ink },
  percent: { fontFamily: fonts.extrabold, color: colors.caramel, fontVariant: ["tabular-nums"] },
  track: { height: BAR, borderRadius: BAR / 2, backgroundColor: colors.white, overflow: "hidden" },
  fill: { height: "100%", borderRadius: BAR / 2, backgroundColor: colors.amber },
  footer: { flexDirection: "row", alignItems: "center", gap: 12 },
  description: { flex: 1, fontFamily: fonts.medium, color: colors.inkSoft },
  button: {
    height: controlHeights.dense,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
  },
  buttonText: { fontFamily: fonts.bold, color: colors.white },
});

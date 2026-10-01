import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import React from "react";
import { StyleSheet, View } from "react-native";
import { tapRate, tapRateLine } from "../reelStudioModels";
import type { StudioHeroProps } from "./StudioHero.types";

/**
 * The studio's one big number and what it led to: total views, then the share
 * of them that tapped an item — attention on the left of the bar, shopping in
 * amber. Likes and comments sit underneath, where they belong.
 */
export function StudioHero({ stats }: StudioHeroProps) {
  const rate = tapRate(stats.views, stats.taps);

  return (
    <View style={styles.card}>
      {/* overline = 11/14 caps · display = 36/42 · caption = 12/16 */}
      <Typography variation="overline" style={styles.label}>
        {`All reels · ${formatCount(stats.total)}`}
      </Typography>
      <Typography variation="display" style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {formatCount(stats.views)}
      </Typography>
      <Typography variation="caption" style={styles.views}>
        views
      </Typography>

      <View
        style={styles.track}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={tapRateLine(stats.views, stats.taps)}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(rate * 100) }}
      >
        <View style={[styles.fill, { width: `${Math.max(rate * 100, rate > 0 ? 4 : 0)}%` }]} />
      </View>
      <Typography variation="caption" style={styles.rate}>
        {tapRateLine(stats.views, stats.taps)}
      </Typography>

      <View style={styles.row}>
        {[
          { label: "Item taps", value: stats.taps },
          { label: "Likes", value: stats.likes },
          { label: "Comments", value: stats.comments },
        ].map((stat) => (
          <View key={stat.label} style={styles.stat}>
            <Typography variation="h4" style={styles.statValue}>
              {formatCount(stat.value)}
            </Typography>
            <Typography variation="caption" style={styles.statLabel}>
              {stat.label}
            </Typography>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, borderRadius: radius.card, backgroundColor: colors.ink },
  label: { color: alpha(colors.white, 0.6) },
  value: { marginTop: 4, fontFamily: fonts.extrabold, color: colors.white, fontVariant: ["tabular-nums"] },
  views: { color: alpha(colors.white, 0.6) },
  track: {
    height: 8,
    marginTop: 18,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.white, 0.12),
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: radius.pill, backgroundColor: colors.amber },
  rate: { marginTop: 8, color: alpha(colors.white, 0.72) },
  row: { flexDirection: "row", gap: 12, marginTop: 18 },
  stat: { flex: 1 },
  statValue: { fontFamily: fonts.extrabold, color: colors.white, fontVariant: ["tabular-nums"] },
  statLabel: { color: alpha(colors.white, 0.6) },
});

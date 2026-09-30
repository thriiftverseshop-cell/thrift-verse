import { LineIcon, PlayBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { formatDuration } from "@/lib/reel-rules";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelGridCardProps } from "./ReelGridCard.types";

/** Portrait video cell, 9:13 (Flow 04 O1 / V7). */
export const REEL_CELL_RATIO = 9 / 13;

const STATE_LABELS = {
  live: "LIVE",
  in_review: "IN REVIEW",
  hidden: "HIDDEN BY YOU",
  removed: "REMOVED",
} as const;

/**
 * One reel in a two-column grid: cover, play badge, view count and the tagged
 * item's price — plus, on your own grid, the badge that says why a reel isn't
 * showing (Flow 04, note 6). Styling lives on the inner View: NativeWind drops
 * a Pressable style function.
 */
export function ReelGridCard({
  thumbnailUri,
  width,
  views,
  price,
  durationMs,
  state,
  onPress,
  onLongPress,
}: ReelGridCardProps) {
  const priceLabel = price !== undefined ? formatRupees(price) : undefined;
  const stateLabel = state && state !== "live" ? STATE_LABELS[state] : undefined;
  const hiddenFromFeeds = state === "hidden" || state === "removed";
  const spoken = [
    "Reel",
    priceLabel,
    stateLabel?.toLowerCase(),
    views !== undefined ? `${views} views` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={spoken}
    >
      {({ pressed }) => (
        <View style={[{ width, height: width / REEL_CELL_RATIO }, styles.cell, pressed && styles.pressed]}>
          <Image source={{ uri: thumbnailUri }} style={styles.image} contentFit="cover" transition={150} />
          {/* A hidden or removed reel is washed out, like a sold listing card. */}
          {hiddenFromFeeds ? <View style={styles.veil} /> : null}

          {stateLabel ? (
            <View style={[styles.stateChip, styles[`chip_${state}` as "chip_hidden"]]}>
              <Typography variation="overline" style={[styles.stateText, hiddenFromFeeds && styles.stateTextOnDark]}>
                {stateLabel}
              </Typography>
            </View>
          ) : null}

          {hiddenFromFeeds ? null : <PlayBadge style={styles.play} />}

          {/* Top-left holds one thing: the state badge when there is one, else the length. */}
          {durationMs && !stateLabel ? (
            <View style={styles.duration}>
              <Typography variation="caption" style={styles.durationText}>
                {formatDuration(durationMs)}
              </Typography>
            </View>
          ) : null}

          {views !== undefined ? (
            <View style={styles.views}>
              <LineIcon
                name={hiddenFromFeeds ? "eye-off" : "eye"}
                size={12}
                color={hiddenFromFeeds ? colors.inkSoft : colors.white}
                strokeWidth={2}
              />
              <Typography
                variation="caption"
                style={[styles.viewsText, hiddenFromFeeds && styles.viewsTextOnLight]}
              >
                {state === "in_review" ? "—" : views.toLocaleString()}
              </Typography>
            </View>
          ) : null}

          {priceLabel ? (
            <View style={styles.priceChip}>
              <Typography variation="caption" style={styles.priceText} numberOfLines={1}>
                {priceLabel}
              </Typography>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    borderRadius: radius.img,
    overflow: "hidden",
    backgroundColor: colors.inkDeep,
  },
  pressed: { opacity: 0.85 },
  image: { width: "100%", height: "100%" },
  veil: { position: "absolute", inset: 0, backgroundColor: alpha(colors.canvas, 0.55) },
  play: { position: "absolute", top: 8, right: 8 },
  stateChip: {
    position: "absolute",
    top: 8,
    left: 8,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chip_hidden: { backgroundColor: alpha(colors.ink, 0.86) },
  chip_in_review: { backgroundColor: colors.warningFill },
  chip_removed: { backgroundColor: colors.errorFill },
  stateText: { fontFamily: fonts.extrabold, color: colors.warningText, letterSpacing: 0.4 },
  stateTextOnDark: { color: colors.white },
  duration: {
    position: "absolute",
    left: 8,
    top: 8,
    borderRadius: 6,
    backgroundColor: alpha(colors.ink, 0.45),
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  durationText: { fontFamily: fonts.bold, color: colors.white },
  views: { position: "absolute", left: 9, bottom: 8, flexDirection: "row", alignItems: "center", gap: 4 },
  viewsText: { fontFamily: fonts.bold, color: colors.white },
  viewsTextOnLight: { color: colors.inkSoft },
  priceChip: {
    position: "absolute",
    right: 8,
    bottom: 8,
    maxWidth: "70%",
    backgroundColor: alpha(colors.white, 0.94),
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  priceText: { fontFamily: fonts.extrabold, color: colors.ink },
});

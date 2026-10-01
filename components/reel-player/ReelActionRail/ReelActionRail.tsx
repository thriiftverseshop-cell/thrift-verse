import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelActionRailProps } from "./ReelActionRail.types";

/** Under a thousand reads as itself; past that, "1.8K" (Flow 04 V1). */
function compact(count: number): string {
  if (count < 1000) return String(count);
  const thousands = count / 1000;
  return `${thousands >= 10 ? Math.round(thousands) : thousands.toFixed(1)}K`;
}

/**
 * The right-hand rail: like, comments, share, save — and, on your own reel,
 * the ⋯ that opens the owner menu instead of a Follow button (Flow 04 O6).
 */
export function ReelActionRail({
  liked,
  likeCount,
  commentCount,
  saved,
  isMine,
  onLike,
  onComments,
  onShare,
  onSave,
  onMore,
}: ReelActionRailProps) {
  return (
    <View style={styles.rail} pointerEvents="box-none">
      <RailButton
        icon="heart"
        label={compact(likeCount)}
        active={liked}
        onPress={onLike}
        accessibilityLabel={liked ? "Unlike this reel" : "Like this reel"}
      />
      <RailButton
        icon="comment"
        label={commentCount > 0 ? compact(commentCount) : "Ask"}
        onPress={onComments}
        accessibilityLabel="Comments"
      />
      <RailButton icon="share" label="Share" onPress={onShare} accessibilityLabel="Share this reel" />
      {isMine ? null : (
        <RailButton
          icon="bookmark"
          label="Save"
          active={saved}
          onPress={onSave}
          accessibilityLabel={saved ? "Saved" : "Save the item in this reel"}
        />
      )}
      {/* Everyone gets the ⋯: the owner's tools on their own reel, and
          reporting on anyone else's — which is where people look for it. */}
      <RailButton
        icon="more"
        label="More"
        onPress={onMore}
        accessibilityLabel={isMine ? "Your reel options" : "More options"}
      />
    </View>
  );
}

function RailButton({
  icon,
  label,
  active,
  onPress,
  accessibilityLabel,
}: {
  icon: "heart" | "comment" | "share" | "bookmark" | "more";
  label: string;
  active?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} hitSlop={6}>
      {({ pressed }) => (
        <View style={styles.button}>
          <View style={[styles.disc, active && styles.discActive, pressed && styles.pressed]}>
            <LineIcon
              name={icon}
              size={19}
              color={colors.white}
              fill={active && (icon === "heart" || icon === "bookmark") ? colors.white : "none"}
              strokeWidth={1.9}
            />
          </View>
          <Typography variation="caption" style={styles.label}>
            {label}
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: { alignItems: "center", gap: 14 },
  button: { alignItems: "center", gap: 3 },
  disc: {
    width: 40,
    height: 40,
    borderRadius: 20,
    // Ink, not white-on-glass: a translucent white disc disappears over a pale
    // video frame, which is exactly where these icons matter most.
    backgroundColor: alpha(colors.ink, 0.55),
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.22),
    alignItems: "center",
    justifyContent: "center",
  },
  discActive: { backgroundColor: colors.amber },
  pressed: { opacity: 0.7 },
  label: {
    color: colors.white,
    fontFamily: fonts.bold,
    // Counts sit outside the disc, so they carry their own shadow.
    textShadowColor: alpha(colors.ink, 0.6),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});

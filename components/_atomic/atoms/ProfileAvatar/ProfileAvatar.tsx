import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import type { ProfileAvatarProps } from "./ProfileAvatar.types";

const RING = 1.5;
const RIM = 3;
/** White gap between the completion arc and the photo. */
const GAP = 3;

/**
 * Round profile photo with a white rim inside a hairline ring. Without a
 * photo it shows the name's first letter on tan.
 *
 * Pass `completion` (0–1) to swap the hairline for a progress ring with a
 * percent pill — amber while there's something left to add, green at 100%.
 * Callers decide when to show it: the Profile screen always does, Home only
 * while the profile is unfinished.
 */
export function ProfileAvatar({ uri, name, size = 88, completion }: ProfileAvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  const hasRing = completion !== undefined && completion !== null;
  const progress = hasRing ? Math.min(1, Math.max(0, completion)) : 0;
  const percent = Math.floor(progress * 100);
  const done = progress >= 1;
  // Scales with the avatar: 5 at 88 (Profile), 3 at 52 (Home).
  const arc = Math.max(3, Math.round(size * 0.055));
  const photoSize = size - (hasRing ? arc + GAP : RING + RIM) * 2;

  const photo = (
    <View style={[styles.photo, { width: photoSize, height: photoSize, borderRadius: photoSize / 2 }]}>
      {uri ? (
        <Image source={{ uri }} style={styles.fill} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.fill, styles.fallback]}>
          <Typography variation="h1" style={[styles.initial, { fontSize: size * 0.36, lineHeight: size * 0.44 }]}>
            {initial}
          </Typography>
        </View>
      )}
    </View>
  );

  if (!hasRing) {
    return (
      <View
        style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]}
        accessibilityRole="image"
        accessibilityLabel={`${name}'s profile photo`}
      >
        <View style={[styles.rim, { borderRadius: size / 2 }]}>{photo}</View>
      </View>
    );
  }

  return (
    <View
      style={[styles.progressRing, { width: size, height: size, borderRadius: size / 2 }]}
      accessibilityRole="image"
      accessibilityLabel={`${name}'s profile photo. Profile ${percent}% complete`}
    >
      {photo}
      <CompletionArc size={size} width={arc} progress={progress} done={done} />
      <View style={[styles.badge, done && styles.badgeDone]}>
        {/* caption = 12/16; small avatars step down to 10 so the pill stays inside the ring */}
        <Typography
          variation="caption"
          style={[styles.badgeText, done && styles.badgeTextDone, size < 64 && styles.badgeTextSmall]}
        >
          {percent}%
        </Typography>
      </View>
    </View>
  );
}

function CompletionArc({
  size,
  width,
  progress,
  done,
}: {
  size: number;
  width: number;
  progress: number;
  done: boolean;
}) {
  const center = size / 2;
  const r = (size - width) / 2;
  const circumference = 2 * Math.PI * r;

  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Circle cx={center} cy={center} r={r} stroke={colors.line} strokeWidth={width} fill="none" />
      {progress > 0 ? (
        // Starts at 12 o'clock and runs clockwise.
        <G rotation={-90} origin={`${center}, ${center}`}>
          <Circle
            cx={center}
            cy={center}
            r={r}
            stroke={done ? colors.success : colors.amber}
            strokeWidth={width}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - progress)}
            fill="none"
          />
        </G>
      ) : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  ring: { padding: RING, backgroundColor: colors.lineStrong },
  rim: { flex: 1, padding: RIM, backgroundColor: colors.white },
  // The arc draws the ring instead, so the ground is plain white.
  progressRing: { alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  photo: { overflow: "hidden", backgroundColor: colors.canvasSunk },
  fill: { width: "100%", height: "100%" },
  fallback: { alignItems: "center", justifyContent: "center", backgroundColor: colors.tanWash },
  initial: { fontFamily: fonts.extrabold, color: colors.caramel },
  // Straddles the bottom of the ring. Amber is fill-only; ink on it passes AA.
  badge: {
    position: "absolute",
    bottom: -7,
    alignSelf: "center",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.white,
    backgroundColor: colors.amber,
  },
  badgeDone: { backgroundColor: colors.successDeep },
  badgeText: { fontFamily: fonts.extrabold, color: colors.ink },
  badgeTextDone: { color: colors.white },
  badgeTextSmall: { fontSize: 10, lineHeight: 13 },
});

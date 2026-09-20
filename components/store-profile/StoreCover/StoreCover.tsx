import { ProfileAvatar } from "@/components/_atomic/atoms";
import { alpha, colors, radius, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { StoreCoverProps } from "./StoreCover.types";

const BAND_HEIGHT = 94;
const AVATAR = 98;

/**
 * The band a store's profile opens on: warm tan, two dashed rings cropped by
 * its edges, and the avatar hung over the join like a shop sign over a door.
 * The rings are the same dashed motif the empty reel tile uses, so the seller
 * side has one ornament rather than several.
 *
 * It is decoration and nothing else — no text, no action — so it stays out of
 * the accessibility tree.
 */
export function StoreCover({ name, avatarUri }: StoreCoverProps) {
  return (
    <View>
      <View style={styles.band} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.ring, styles.ringTop]} />
        <View style={[styles.ring, styles.ringBottom]} />
      </View>
      <View style={styles.avatar}>
        <ProfileAvatar uri={avatarUri} name={name} size={AVATAR} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    height: BAND_HEIGHT,
    marginHorizontal: spacing.gutter,
    borderRadius: radius.gallery,
    borderWidth: 1,
    borderColor: colors.tanLine,
    backgroundColor: colors.tanWash,
    overflow: "hidden",
  },
  ring: {
    position: "absolute",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: alpha(colors.caramel, 0.4),
  },
  ringTop: { top: -36, right: -28, width: 116, height: 116, borderRadius: 58 },
  ringBottom: { bottom: -40, left: -22, width: 100, height: 100, borderRadius: 50, borderColor: alpha(colors.caramel, 0.25) },
  // Hung half over the band's bottom edge.
  avatar: { alignItems: "center", marginTop: -(AVATAR / 2) },
});

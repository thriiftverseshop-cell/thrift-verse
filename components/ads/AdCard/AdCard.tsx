import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius } from "@/constants/tokens";
import { trackAdImpression } from "@/lib/ad-tracking";
import { Image } from "expo-image";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { AdCardProps } from "./AdCard.types";

/** How long a poster must stay on screen before it counts as a view. */
const IMPRESSION_DELAY_MS = 1000;

/**
 * One poster: the admin's 3:1 image, tappable when it links somewhere. A
 * campaign that hasn't opened yet carries a "Coming soon" tag. Only admin
 * posters count views; campaign posters aren't ad rows.
 */
export function AdCard({ poster, spot, width, height, onPress, visible }: AdCardProps) {
  const tracked = poster.source === "ad";
  useEffect(() => {
    if (!visible || !tracked) return;
    const timer = setTimeout(() => trackAdImpression(poster.id, spot), IMPRESSION_DELAY_MS);
    return () => clearTimeout(timer);
  }, [visible, tracked, poster.id, spot]);

  const spoken = poster.comingSoon ? `Coming soon. ${poster.title}` : poster.title;

  return (
    <Pressable
      onPress={onPress ?? undefined}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "image"}
      accessibilityLabel={spoken}
      style={[styles.image, { width, height }]}
    >
      <Image
        source={{ uri: poster.imageUrl }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
        accessible={false}
      />
      {poster.comingSoon ? (
        <View style={styles.tag} pointerEvents="none">
          <Typography variation="overline" style={styles.tagText}>
            Coming soon
          </Typography>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  image: {
    borderRadius: radius.gallery,
    overflow: "hidden",
    backgroundColor: alpha(colors.ink, 0.06),
  },
  // Top right, clear of the carousel dots (bottom centre). The admin
  // cropper marks the same spot so artwork keeps text out of it.
  tag: {
    position: "absolute",
    top: 10,
    right: 12,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: alpha(colors.ink, 0.55),
  },
  tagText: {
    color: colors.white,
    letterSpacing: 0.4,
  },
});

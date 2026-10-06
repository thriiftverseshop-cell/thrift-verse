import { PromoArt, PromoTicket } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius } from "@/constants/tokens";
import { trackAdImpression } from "@/lib/ad-tracking";
import { Image } from "expo-image";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { AdCardProps } from "./AdCard.types";

/** How long an ad must stay on screen before it counts as a view. */
const IMPRESSION_DELAY_MS = 1000;

const noop = () => {};

/**
 * One admin ad. A text ad is drawn with PromoTicket, so it matches the
 * built-in slides; an image ad shows the admin's crop, which is already the
 * placement's exact ratio. Sponsored ads always carry the tag; a campaign
 * that hasn't opened yet reads "Coming soon".
 */
export function AdCard({ ad, placement, width, height, imageUris, onPress, visible }: AdCardProps) {
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => trackAdImpression(ad.id, placement), IMPRESSION_DELAY_MS);
    return () => clearTimeout(timer);
  }, [visible, ad.id, placement]);

  // A text ad says "Coming soon" on its CTA; artwork can't, so it gets the tag.
  const tagText = ad.sponsored ? "Sponsored" : ad.comingSoon && ad.style === "image" ? "Coming soon" : null;
  const tag = tagText ? (
    <View style={styles.tag} pointerEvents="none">
      <Typography variation="overline" style={styles.tagText}>
        {tagText}
      </Typography>
    </View>
  ) : null;

  if (ad.style === "ticket") {
    return (
      <View style={{ width }}>
        <PromoTicket
          label={ad.label}
          eyebrow={ad.eyebrow ?? undefined}
          headline={ad.headline}
          highlight={ad.highlight ?? undefined}
          ctaLabel={ad.comingSoon ? "Coming soon" : ad.ctaLabel}
          caption={ad.caption ?? undefined}
          art={<PromoArt variant="polaroids" imageUris={imageUris} />}
          onPress={onPress ?? noop}
        />
        {tag}
      </View>
    );
  }

  const spoken = tagText ? `${tagText}. ${ad.altText}` : ad.altText;

  return (
    <Pressable
      onPress={onPress ?? undefined}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "image"}
      accessibilityLabel={spoken}
      style={[styles.image, { width, height }]}
    >
      <Image
        source={{ uri: ad.creative.url }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
        accessible={false}
      />
      {tag}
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

import { PROMO_TICKET_HEIGHT } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { useAdPress } from "@/hooks/useAdPress";
import { useLiveAds } from "@/hooks/useLiveAds";
import React from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { AdCard } from "../AdCard";

/**
 * The top of Explore before a search: the highest-priority live ad for the
 * explore_top slot, or nothing. Image ads are cropped 2:1 by the admin panel;
 * text ads use the same ticket as the home carousel.
 */
export function ExploreAdBanner() {
  const { width } = useWindowDimensions();
  const { ads } = useLiveAds("explore_top");
  const adPress = useAdPress("explore_top");
  const ad = ads[0];
  if (!ad) return null;

  const cardWidth = width - spacing.gutter * 2;
  const cardHeight = ad.style === "image" ? cardWidth / 2 : PROMO_TICKET_HEIGHT;

  return (
    <View style={styles.wrap}>
      <AdCard
        ad={ad}
        placement="explore_top"
        width={cardWidth}
        height={cardHeight}
        onPress={adPress(ad)}
        visible
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
});

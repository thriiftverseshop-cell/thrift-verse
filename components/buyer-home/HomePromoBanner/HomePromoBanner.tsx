import { AdCard } from "@/components/ads";
import { Carousel } from "@/components/ui/Carousel";
import { alpha, colors, spacing } from "@/constants/tokens";
import React, { useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import type { HomePromoBannerProps } from "./HomePromoBanner.types";

/** Posters are cropped 3:1 by the admin panel (1080×360). */
const POSTER_RATIO = 3;

/**
 * The poster carousel on buyer Home and Store Home: live campaign posters
 * first, then the admin's posters, with dots laid over the image. Hidden
 * when nothing is live.
 */
export function HomePromoBanner({ posters, spot, posterPress }: HomePromoBannerProps) {
  const { width } = useWindowDimensions();
  const itemWidth = width - spacing.gutter * 2;
  const itemHeight = Math.round(itemWidth / POSTER_RATIO);
  // The page on screen, so a poster only counts a view while it's actually shown.
  const [current, setCurrent] = useState(0);

  if (posters.length === 0) return null;

  return (
    <Carousel
      data={posters}
      itemWidth={itemWidth}
      itemHeight={itemHeight}
      contentInset={spacing.gutter}
      snapMode="item"
      autoPlayInterval={5000}
      onItemChange={setCurrent}
      containerStyle={styles.container}
      showDots={posters.length > 1}
      dotsContainerClassName="flex-row justify-center items-center"
      dotsContainerStyle={styles.dots}
      activeDotStyle={styles.dotActive}
      inactiveDotStyle={styles.dot}
      renderItem={(poster, index) => (
        <AdCard
          key={poster.id}
          poster={poster}
          spot={spot}
          width={itemWidth}
          height={itemHeight}
          onPress={posterPress(poster)}
          visible={index === current}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: spacing.lg,
  },
  dots: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 10,
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: alpha(colors.white, 0.35),
  },
  dotActive: {
    width: 18,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.white,
  },
});

import { PROMO_TICKET_HEIGHT, PromoArt, PromoTicket } from "@/components/_atomic/molecules";
import { AdCard } from "@/components/ads";
import { Carousel } from "@/components/ui/Carousel";
import { alpha, colors, spacing } from "@/constants/tokens";
import React, { useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { buildPromoSlides } from "./buildPromoSlides";
import type { HomePromoBannerProps } from "./HomePromoBanner.types";

/**
 * Home section 4 — promo banner. Pages through live admin ads, then the
 * free-delivery campaign (when running) and the Thrift Coin card, with dots
 * laid over the ticket.
 */
export function HomePromoBanner({
  campaign,
  coins,
  ads,
  imageUris,
  onShop,
  onCoins,
  adPress,
}: HomePromoBannerProps) {
  const { width } = useWindowDimensions();
  const slides = buildPromoSlides(campaign, coins, ads);
  const itemWidth = width - spacing.gutter * 2;
  // The page on screen, so an ad only counts a view while it's actually shown.
  const [current, setCurrent] = useState(0);

  return (
    <Carousel
      data={slides}
      itemWidth={itemWidth}
      itemHeight={PROMO_TICKET_HEIGHT}
      contentInset={spacing.gutter}
      snapMode="item"
      autoPlayInterval={5000}
      onItemChange={setCurrent}
      containerStyle={styles.container}
      dotsContainerClassName="flex-row justify-center items-center"
      dotsContainerStyle={styles.dots}
      activeDotStyle={styles.dotActive}
      inactiveDotStyle={styles.dot}
      renderItem={(slide, index) =>
        slide.type === "ad" ? (
          <AdCard
            key={slide.id}
            ad={slide.ad}
            placement="home_hero"
            width={itemWidth}
            height={PROMO_TICKET_HEIGHT}
            imageUris={imageUris}
            onPress={adPress(slide.ad)}
            visible={index === current}
          />
        ) : (
          <PromoTicket
            key={slide.id}
            label={slide.label}
            eyebrow={slide.eyebrow}
            headline={slide.headline}
            highlight={slide.highlight}
            ctaLabel={slide.ctaLabel}
            caption={slide.caption}
            art={<PromoArt variant={slide.art} imageUris={imageUris} />}
            onPress={slide.action === "shop" ? onShop : onCoins}
          />
        )
      }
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

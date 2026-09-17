import { PROMO_TICKET_HEIGHT, PromoArt, PromoTicket } from "@/components/_atomic/molecules";
import { Carousel } from "@/components/ui/Carousel";
import { alpha, colors, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { buildPromoSlides } from "./buildPromoSlides";
import type { HomePromoBannerProps } from "./HomePromoBanner.types";

/**
 * Home section 4 — promo banner. Pages between the free-delivery campaign
 * (when running) and the Thrift Coin card, with dots laid over the ticket.
 */
export function HomePromoBanner({ campaign, coins, imageUris, onShop, onCoins }: HomePromoBannerProps) {
  const { width } = useWindowDimensions();
  const slides = buildPromoSlides(campaign, coins);

  return (
    <Carousel
      data={slides}
      itemWidth={width - spacing.gutter * 2}
      itemHeight={PROMO_TICKET_HEIGHT}
      contentInset={spacing.gutter}
      snapMode="item"
      autoPlayInterval={0}
      containerStyle={styles.container}
      dotsContainerClassName="flex-row justify-center items-center"
      dotsContainerStyle={styles.dots}
      activeDotStyle={styles.dotActive}
      inactiveDotStyle={styles.dot}
      renderItem={({ id, art, action, ...ticket }) => (
        <PromoTicket
          key={id}
          {...ticket}
          art={<PromoArt variant={art} imageUris={imageUris} />}
          onPress={action === "shop" ? onShop : onCoins}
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

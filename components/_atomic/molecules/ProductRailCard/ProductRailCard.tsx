import { ConditionChip, StatusBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import { useProductSale } from "@/hooks/usePlatformOffers";
import { formatRupees } from "@/lib/format-currency";
import { priceDisplay } from "@/lib/product-discount";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ProductRailCardProps } from "./ProductRailCard.types";

/** Photo side for rail cards (mock 118 × ~1.2). */
export const RAIL_CARD_SIZE = 140;

/**
 * Compact square product card for sideways rails: photo, condition chip, name,
 * price. A discounted item adds a green "-55%" pill, a green price and its red
 * struck "was" price; a live Thriftverse offer ("15% off") wins over it.
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function ProductRailCard({ title, price, discount, offerProduct, imageUri, condition, onPress }: ProductRailCardProps) {
  const shown = priceDisplay(price, discount, useProductSale(offerProduct));
  const deal = shown.was != null ? shown : null;
  const priceLabel = formatRupees(shown.price);
  const spoken = [title, priceLabel, deal ? `${deal.badge}, was ${formatRupees(deal.was ?? 0)}` : null]
    .filter(Boolean)
    .join(", ");

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken}>
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <View style={styles.photo}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.image} contentFit="cover" transition={150} />
            ) : null}
            {deal?.badge ? <StatusBadge label={deal.badge} tone="deal" style={styles.discount} /> : null}
            <ConditionChip condition={condition} style={styles.chip} />
          </View>
          {/* label = 13/18 semibold · price = 15/20 extrabold */}
          <Typography variation="label" style={styles.name} numberOfLines={1}>
            {title}
          </Typography>
          <View style={styles.priceRow}>
            <Typography variation="price" style={[styles.price, deal && styles.dealPrice]}>
              {priceLabel}
            </Typography>
            {deal ? (
              <Typography variation="caption" style={styles.was} numberOfLines={1}>
                {formatRupees(deal.was ?? 0)}
              </Typography>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: RAIL_CARD_SIZE,
  },
  pressed: {
    opacity: 0.85,
  },
  photo: {
    width: RAIL_CARD_SIZE,
    height: RAIL_CARD_SIZE,
    borderRadius: radius.img,
    overflow: "hidden",
    backgroundColor: colors.canvasSunk,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  discount: {
    position: "absolute",
    top: 10,
    left: 10,
  },
  chip: {
    position: "absolute",
    left: 10,
    bottom: 10,
    maxWidth: "85%",
  },
  name: {
    marginTop: 8,
    color: colors.ink,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  price: {
    color: colors.ink,
  },
  dealPrice: {
    color: colors.deal,
  },
  was: {
    flexShrink: 1,
    fontFamily: fonts.medium,
    color: colors.dealWas,
    textDecorationLine: "line-through",
  },
});

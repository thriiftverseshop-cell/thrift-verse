import { ConditionChip, ListingStatusChip, SaveHeart, StatusBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import { useProductSale } from "@/hooks/usePlatformOffers";
import { formatRupees } from "@/lib/format-currency";
import { priceDisplay } from "@/lib/product-discount";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ProductGridCardProps } from "./ProductGridCard.types";

/**
 * Two-column product card: 4:5 photo with a heart and a condition (or listing
 * status) chip, then the brand when known, name, price and a seller / meta
 * line. A discounted item adds a solid green "-55%" pill in the photo's free corner, turns the price
 * green, and sets its red struck "was" price beside it — the pill would crowd a
 * 2-up price row. A live Thriftverse offer takes the same slots ("15% off",
 * offer price, struck list price) and wins over the seller's deal. Sold items get a
 * pale wash over the photo. Styling lives on the inner View: NativeWind drops
 * a Pressable style function.
 */
export function ProductGridCard({
  title,
  price,
  discount,
  offerProduct,
  imageUri,
  condition,
  status,
  brand,
  sellerHandle,
  meta,
  saved = false,
  onToggleSave,
  width,
  onPress,
}: ProductGridCardProps) {
  // A sold piece has nothing left to sell, so it drops the deal framing.
  const sold = status === "sold";
  const sale = useProductSale(sold ? null : offerProduct);
  const shown = priceDisplay(price, sold ? null : discount, sale);
  const deal = shown.was != null ? shown : null;
  const priceLabel = formatRupees(shown.price);
  const footnote = meta ?? (sellerHandle ? `@${sellerHandle}` : null);
  const spoken = [
    brand,
    title,
    priceLabel,
    deal ? `${deal.badge}, was ${formatRupees(deal.was ?? 0)}` : null,
    status === "sold" ? "sold" : null,
    footnote,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken}>
      {({ pressed }) => (
        <View style={[{ width }, pressed && styles.pressed]}>
          <View style={styles.photo}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.image} contentFit="cover" transition={150} />
            ) : null}
            {status === "sold" ? <View style={styles.soldWash} /> : null}
            {deal?.badge ? <StatusBadge label={deal.badge} tone="deal" style={styles.discount} /> : null}
            {onToggleSave ? <SaveHeart saved={saved} onPress={onToggleSave} style={styles.heart} /> : null}
            {status ? (
              <ListingStatusChip status={status} style={styles.chip} />
            ) : (
              <ConditionChip condition={condition} style={styles.chip} />
            )}
          </View>
          {/* body-sm = 15/21 · h4 = 16/22 · caption = 12/16 */}
          {brand ? (
            <Typography variation="caption" style={styles.brand} numberOfLines={1}>
              {brand}
            </Typography>
          ) : null}
          <Typography variation="body-sm" style={[styles.name, brand ? styles.nameUnderBrand : null]} numberOfLines={1}>
            {title}
          </Typography>
          <View style={styles.priceRow}>
            <Typography variation="h4" style={[styles.price, deal && styles.dealPrice]}>
              {priceLabel}
            </Typography>
            {deal ? (
              <Typography variation="caption" style={styles.was} numberOfLines={1}>
                {formatRupees(deal.was ?? 0)}
              </Typography>
            ) : null}
          </View>
          {footnote ? (
            <Typography variation="caption" style={styles.footnote} numberOfLines={1}>
              {footnote}
            </Typography>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  photo: {
    width: "100%",
    aspectRatio: 4 / 5,
    borderRadius: radius.img,
    overflow: "hidden",
    backgroundColor: colors.canvasSunk,
  },
  image: { width: "100%", height: "100%" },
  soldWash: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: alpha(colors.white, 0.45) },
  heart: { position: "absolute", top: 10, right: 10 },
  discount: { position: "absolute", top: 10, left: 10 },
  chip: { position: "absolute", left: 10, bottom: 10, maxWidth: "80%" },
  brand: { marginTop: 10, fontFamily: fonts.bold, color: colors.inkSoft },
  name: { marginTop: 10, fontFamily: fonts.semibold, color: colors.ink },
  nameUnderBrand: { marginTop: 0 },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  price: { fontFamily: fonts.extrabold, color: colors.ink },
  dealPrice: { color: colors.deal },
  was: { flexShrink: 1, fontFamily: fonts.medium, color: colors.dealWas, textDecorationLine: "line-through" },
  footnote: { marginTop: 2, fontFamily: fonts.regular, color: colors.inkFaint },
});

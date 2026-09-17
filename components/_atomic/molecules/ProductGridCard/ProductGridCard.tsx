import { ConditionChip, ListingStatusChip, SaveHeart } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ProductGridCardProps } from "./ProductGridCard.types";

/**
 * Two-column product card: 4:5 photo with a heart and a condition (or listing
 * status) chip, then name, price and a seller / meta line. Sold items get a
 * pale wash over the photo. Styling lives on the inner View: NativeWind drops
 * a Pressable style function.
 */
export function ProductGridCard({
  title,
  price,
  imageUri,
  condition,
  status,
  sellerHandle,
  meta,
  saved = false,
  onToggleSave,
  width,
  onPress,
}: ProductGridCardProps) {
  const priceLabel = formatRupees(price);
  const footnote = meta ?? (sellerHandle ? `@${sellerHandle}` : null);
  const spoken = [title, priceLabel, status === "sold" ? "sold" : null, footnote].filter(Boolean).join(", ");

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken}>
      {({ pressed }) => (
        <View style={[{ width }, pressed && styles.pressed]}>
          <View style={styles.photo}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.image} contentFit="cover" transition={150} />
            ) : null}
            {status === "sold" ? <View style={styles.soldWash} /> : null}
            {onToggleSave ? <SaveHeart saved={saved} onPress={onToggleSave} style={styles.heart} /> : null}
            {status ? (
              <ListingStatusChip status={status} style={styles.chip} />
            ) : (
              <ConditionChip condition={condition} style={styles.chip} />
            )}
          </View>
          {/* body-sm = 15/21 · h4 = 16/22 · caption = 12/16 */}
          <Typography variation="body-sm" style={styles.name} numberOfLines={1}>
            {title}
          </Typography>
          <Typography variation="h4" style={styles.price}>
            {priceLabel}
          </Typography>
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
  chip: { position: "absolute", left: 10, bottom: 10, maxWidth: "80%" },
  name: { marginTop: 10, fontFamily: fonts.semibold, color: colors.ink },
  price: { fontFamily: fonts.extrabold, color: colors.ink },
  footnote: { marginTop: 2, fontFamily: fonts.regular, color: colors.inkFaint },
});

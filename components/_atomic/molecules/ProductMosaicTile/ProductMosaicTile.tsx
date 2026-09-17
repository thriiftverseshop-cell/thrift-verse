import { SaveHeart } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ProductMosaicTileProps } from "./ProductMosaicTile.types";

/**
 * Photo-first product tile for the discovery mosaic: full-bleed image, save
 * heart top-right, price pill bottom-left.
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function ProductMosaicTile({ title, price, imageUri, height, saved = false, onToggleSave, onPress }: ProductMosaicTileProps) {
  const priceLabel = formatRupees(price);

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${priceLabel}`}>
      {({ pressed }) => (
        <View style={[styles.tile, { height }, pressed && styles.pressed]}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} contentFit="cover" transition={150} />
          ) : null}
          {onToggleSave ? <SaveHeart saved={saved} onPress={onToggleSave} style={styles.heart} /> : null}
          <View style={styles.pricePill}>
            {/* label = 13/18, extrabold like other prices */}
            <Typography variation="label" style={styles.priceText} numberOfLines={1}>
              {priceLabel}
            </Typography>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: "100%",
    borderRadius: radius.img,
    overflow: "hidden",
    backgroundColor: colors.canvasSunk,
  },
  pressed: { opacity: 0.85 },
  image: { width: "100%", height: "100%" },
  heart: { position: "absolute", top: 10, right: 10 },
  pricePill: {
    position: "absolute",
    left: 10,
    bottom: 10,
    maxWidth: "80%",
    backgroundColor: alpha(colors.white, 0.95),
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  priceText: { fontFamily: fonts.extrabold, color: colors.ink },
});

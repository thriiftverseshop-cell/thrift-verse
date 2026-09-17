import { ConditionChip } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ProductRailCardProps } from "./ProductRailCard.types";

/** Photo side for rail cards (mock 118 × ~1.2). */
export const RAIL_CARD_SIZE = 140;

/**
 * Compact square product card for sideways rails: photo, condition chip, name, price.
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function ProductRailCard({ title, price, imageUri, condition, onPress }: ProductRailCardProps) {
  const priceLabel = formatRupees(price);

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${priceLabel}`}>
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <View style={styles.photo}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.image} contentFit="cover" transition={150} />
            ) : null}
            <ConditionChip condition={condition} style={styles.chip} />
          </View>
          {/* label = 13/18 semibold · price = 15/20 extrabold */}
          <Typography variation="label" style={styles.name} numberOfLines={1}>
            {title}
          </Typography>
          <Typography variation="price" style={styles.price}>
            {priceLabel}
          </Typography>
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
  price: {
    color: colors.ink,
  },
});

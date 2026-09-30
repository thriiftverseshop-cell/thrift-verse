import { ListingStatusChip } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { productImageUri } from "@/lib/home-feed";
import { listingStatus } from "@/lib/listing-status";
import { storeListingMeta } from "../shopModels";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ShopProductRowProps } from "./ShopProductRow.types";

const THUMB = 56;

/**
 * One product in My Shop's list: photo, title, how it's doing, price and its
 * state. A list rather than a grid — a seller scans this for the one item they
 * need to edit, and a row holds more words than a card does.
 *
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function ShopProductRow({ product, isLast = false, onPress }: ShopProductRowProps) {
  const status = listingStatus(product);
  const meta = storeListingMeta(product);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${product.title}, ${formatRupees(product.price)}, ${meta}`}
    >
      {({ pressed }) => (
        <View style={[styles.row, isLast && styles.rowLast, pressed && styles.pressed]}>
          <Image source={{ uri: productImageUri(product) }} style={styles.thumb} contentFit="cover" transition={150} />

          <View style={styles.text}>
            {/* body-sm = 15/21 · caption = 12/16 */}
            <Typography variation="body-sm" style={styles.title} numberOfLines={1}>
              {product.title}
            </Typography>
            <Typography variation="caption" style={styles.meta} numberOfLines={1}>
              {meta}
            </Typography>
          </View>

          <View style={styles.right}>
            {/* price = 15/20 extrabold, tabular */}
            <Typography variation="price" style={styles.price} numberOfLines={1}>
              {formatRupees(product.price)}
            </Typography>
            <ListingStatusChip status={status} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowLast: { borderBottomWidth: 0 },
  pressed: { backgroundColor: colors.canvas },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.img, backgroundColor: colors.canvasSunk },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: fonts.semibold, color: colors.ink },
  meta: { color: colors.inkFaint },
  right: { alignItems: "flex-end", gap: spacing.xs },
  price: { color: colors.ink },
});

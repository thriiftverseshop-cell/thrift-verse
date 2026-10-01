import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { productImageUri } from "@/lib/home-feed";
import { listingStatus } from "@/lib/listing-status";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { TagItemRowProps } from "./TagItemRow.types";

/**
 * One listing in the tag sheet: a checkbox, the photo, title and price, and an
 * IN REVIEW chip when its reel would wait for approval. Styling lives on the
 * inner View: NativeWind drops a Pressable style function.
 */
export function TagItemRow({ product, selected, blocked, showStock = false, onPress }: TagItemRowProps) {
  const status = listingStatus(product);
  const stock = showStock && product.availability_count > 0 ? ` · ${product.availability_count} in stock` : "";

  return (
    <Pressable
      onPress={onPress}
      disabled={blocked}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled: blocked }}
      accessibilityLabel={`${product.title}, ${formatRupees(product.price)}`}
    >
      {({ pressed }) => (
        <View style={[styles.row, pressed && styles.pressed, blocked && styles.blocked]}>
          <View style={[styles.box, selected && styles.boxOn]}>
            {selected ? <LineIcon name="check" size={12} color={colors.white} strokeWidth={3} /> : null}
          </View>
          <Image source={{ uri: productImageUri(product) }} style={styles.thumb} contentFit="cover" />
          <View style={styles.text}>
            {/* body-xs = 12/16 · caption = 12/16 */}
            <Typography variation="body-xs" style={styles.title} numberOfLines={1}>
              {product.title}
            </Typography>
            <Typography variation="caption" style={styles.meta}>
              {formatRupees(product.price)}
              {status === "review" ? " · In review" : ""}
              {stock}
            </Typography>
          </View>
          {status === "review" ? (
            <View style={styles.reviewChip}>
              <Typography variation="overline" style={styles.reviewChipText}>
                IN REVIEW
              </Typography>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pressed: { opacity: 0.7 },
  blocked: { opacity: 0.45 },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  thumb: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.canvasSunk },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.semibold, color: colors.ink },
  meta: { color: colors.inkFaint },
  reviewChip: {
    borderRadius: radius.pill,
    backgroundColor: colors.warningFill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reviewChipText: { color: colors.warningText, letterSpacing: 0.4 },
});

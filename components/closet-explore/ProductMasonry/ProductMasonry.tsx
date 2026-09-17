import { ProductMosaicTile } from "@/components/_atomic/molecules";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { radius, spacing } from "@/constants/tokens";
import { productImageUri } from "@/lib/home-feed";
import type { ProductWithStore } from "@/lib/types/database";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ProductMasonryProps } from "./ProductMasonry.types";

// Staggered heights per column (Flow 01 mosaic × ~1.2), repeating every three tiles.
const COLUMN_HEIGHTS = [
  [240, 300, 216],
  [300, 216, 240],
];
const SKELETON_PER_COLUMN = 3;

/** Two-column staggered photo grid for Explore discovery. */
export function ProductMasonry({ products, loading, onPressProduct, isSaved, onToggleSave }: ProductMasonryProps) {
  const columns: ProductWithStore[][] = [[], []];
  products.forEach((product, index) => columns[index % 2].push(product));

  return (
    <View style={styles.grid}>
      {COLUMN_HEIGHTS.map((heights, col) => (
        <View key={col} style={styles.column}>
          {loading
            ? Array.from({ length: SKELETON_PER_COLUMN }, (_, row) => (
                <SkeletonLoader key={row} width="100%" height={heights[row % 3]} borderRadius={radius.img} />
              ))
            : columns[col].map((product, row) => (
                <ProductMosaicTile
                  key={product.id}
                  title={product.title}
                  price={product.price}
                  imageUri={productImageUri(product)}
                  height={heights[row % 3]}
                  saved={isSaved(product.id)}
                  onToggleSave={() => onToggleSave(product.id)}
                  onPress={() => onPressProduct(product)}
                />
              ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 14,
    paddingHorizontal: spacing.gutter,
  },
  column: {
    flex: 1,
    gap: 12,
  },
});

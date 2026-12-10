import { ProductMosaicTile, ReelGridCard } from "@/components/_atomic/molecules";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { radius, spacing } from "@/constants/tokens";
import { productImageUri } from "@/lib/home-feed";
import type { ProductWithStore } from "@/lib/types/database";
import type { Reel } from "@/lib/types/reels";
import React from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import type { ProductMasonryProps } from "./ProductMasonry.types";

// Staggered heights per column (Flow 01 mosaic × ~1.2), repeating every three tiles.
const COLUMN_HEIGHTS = [
  [240, 300, 216],
  [300, 216, 240],
];
const SKELETON_PER_COLUMN = 3;
const GAP = 12;
// A reel takes the second tile, then every fifth after it. The odd spacing
// alternates reels between the columns instead of stacking them down one side.
const REEL_FIRST_SLOT = 1;
const REEL_EVERY = 5;

type Tile = { kind: "product"; product: ProductWithStore } | { kind: "reel"; reel: Reel };

/** The products in order, with a reel dropped into every REEL_EVERY-th tile while reels last. */
function mixTiles(products: ProductWithStore[], reels: Reel[]): Tile[] {
  const tiles: Tile[] = [];
  let next = 0;
  for (const product of products) {
    if (next < reels.length && tiles.length % REEL_EVERY === REEL_FIRST_SLOT) {
      tiles.push({ kind: "reel", reel: reels[next++] });
    }
    tiles.push({ kind: "product", product });
  }
  return tiles;
}

/** Two-column staggered photo grid for Explore discovery, with portrait reel tiles mixed in. */
export function ProductMasonry({
  products,
  reels = [],
  loading,
  onPressProduct,
  onPressReel,
  isSaved,
  onToggleSave,
}: ProductMasonryProps) {
  const { width } = useWindowDimensions();
  const columnWidth = (width - spacing.gutter * 2 - GAP) / 2;
  const columns: Tile[][] = [[], []];
  mixTiles(products, reels).forEach((tile, index) => columns[index % 2].push(tile));

  return (
    <View style={styles.grid}>
      {COLUMN_HEIGHTS.map((heights, col) => (
        <View key={col} style={styles.column}>
          {loading
            ? Array.from({ length: SKELETON_PER_COLUMN }, (_, row) => (
                <SkeletonLoader key={row} width="100%" height={heights[row % 3]} borderRadius={radius.img} />
              ))
            : columns[col].map((tile, row) =>
                tile.kind === "reel" ? (
                  <ReelGridCard
                    key={`reel-${tile.reel.id}`}
                    width={columnWidth}
                    thumbnailUri={tile.reel.thumbnailUrl}
                    views={tile.reel.viewCount}
                    price={tile.reel.products[0]?.price}
                    durationMs={tile.reel.durationMs}
                    onPress={() => onPressReel?.(tile.reel)}
                  />
                ) : (
                  <ProductMosaicTile
                    key={tile.product.id}
                    title={tile.product.title}
                    price={tile.product.price}
                    imageUri={productImageUri(tile.product)}
                    height={heights[row % 3]}
                    saved={isSaved(tile.product.id)}
                    onToggleSave={() => onToggleSave(tile.product.id, tile.product)}
                    onPress={() => onPressProduct(tile.product)}
                  />
                ),
              )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    gap: GAP,
    paddingTop: 14,
    paddingHorizontal: spacing.gutter,
  },
  column: {
    flex: 1,
    gap: GAP,
  },
});

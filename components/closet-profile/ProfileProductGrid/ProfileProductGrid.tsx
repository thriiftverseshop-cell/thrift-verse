import { EmptyState, ProductGridCardSkeleton } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import type { ProfileProductGridProps } from "./ProfileProductGrid.types";

const COLUMN_GAP = 12;
const SKELETON_COUNT = 4;

/** Two-column grid under the profile tabs, with skeletons while loading and an empty message. */
export function ProfileProductGrid<T extends { id: string }>({ items, loading, empty, renderCard }: ProfileProductGridProps<T>) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.gutter * 2 - COLUMN_GAP) / 2;

  if (!loading && items.length === 0) {
    return (
      <View style={styles.empty}>
        <EmptyState icon={empty.icon} title={empty.title} description={empty.description} />
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {loading
        ? Array.from({ length: SKELETON_COUNT }, (_, i) => <ProductGridCardSkeleton key={i} width={cardWidth} />)
        : items.map((item) => <React.Fragment key={item.id}>{renderCard(item, cardWidth)}</React.Fragment>)}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: COLUMN_GAP,
    rowGap: 20,
    paddingTop: 14,
    paddingHorizontal: spacing.gutter,
  },
  empty: { paddingTop: spacing.md },
});

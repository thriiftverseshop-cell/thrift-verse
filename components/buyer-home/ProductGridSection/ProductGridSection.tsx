import {
  ProductGridCard,
  ProductGridCardSkeleton,
  SectionHeader,
} from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { cardBrandName } from "@/lib/brands";
import { productImageUri } from "@/lib/home-feed";
import { productDiscount } from "@/lib/product-discount";
import React from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import type { ProductGridSectionProps } from "./ProductGridSection.types";

const COLUMN_GAP = 12;
const SKELETON_COUNT = 4;

/** Titled two-column product grid — Home's "Picked for you" section. */
export function ProductGridSection({
  title,
  detail,
  onPressDetail,
  actionLabel,
  onAction,
  products,
  loading,
  onPressProduct,
  isSaved,
  onToggleSave,
}: ProductGridSectionProps) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.gutter * 2 - COLUMN_GAP) / 2;

  if (!loading && products.length === 0) return null;

  return (
    <View>
      <SectionHeader
        title={title}
        detail={detail}
        onPressDetail={onPressDetail}
        actionLabel={actionLabel}
        onAction={onAction}
      />
      <View style={styles.grid}>
        {loading
          ? Array.from({ length: SKELETON_COUNT }, (_, i) => (
              <ProductGridCardSkeleton key={i} width={cardWidth} />
            ))
          : products.map((product) => (
              <ProductGridCard
                key={product.id}
                title={product.title}
                brand={cardBrandName(product)}
                price={product.price}
                discount={productDiscount(product.details, product.price)}
                offerProduct={product}
                imageUri={productImageUri(product)}
                condition={product.condition}
                sellerHandle={product.store?.store_username}
                saved={isSaved(product.id)}
                onToggleSave={() => onToggleSave(product.id, product)}
                width={cardWidth}
                onPress={() => onPressProduct(product)}
              />
            ))}
      </View>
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
});

import {
  ProductRailCard,
  ProductRailCardSkeleton,
  SectionHeader,
} from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { productImageUri } from "@/lib/home-feed";
import { productDiscount } from "@/lib/product-discount";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import type { ProductRailSectionProps } from "./ProductRailSection.types";

const SKELETON_COUNT = 3;

/**
 * Titled sideways rail of square product cards — Home's "Fresh drops" and
 * "More finds" sections.
 */
export function ProductRailSection({
  title,
  actionLabel,
  onAction,
  products,
  loading,
  onPressProduct,
}: ProductRailSectionProps) {
  if (!loading && products.length === 0) return null;

  return (
    <View>
      <SectionHeader title={title} actionLabel={actionLabel} onAction={onAction} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {loading
          ? Array.from({ length: SKELETON_COUNT }, (_, i) => <ProductRailCardSkeleton key={i} />)
          : products.map((product) => (
              <ProductRailCard
                key={product.id}
                title={product.title}
                price={product.price}
                discount={productDiscount(product.details, product.price)}
                offerProduct={product}
                imageUri={productImageUri(product)}
                condition={product.condition}
                onPress={() => onPressProduct(product)}
              />
            ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
  },
});

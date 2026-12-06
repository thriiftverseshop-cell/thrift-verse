import {
  EmptyState,
  OutlinePillButton,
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
import type { MarketplaceSectionProps } from "./MarketplaceSection.types";

const GAP = 12;
const PREVIEW = 4;

/** A peek at what other sellers list — four pieces and the way into Explore. */
export function MarketplaceSection({ products, loading, onOpenProduct, onExplore }: MarketplaceSectionProps) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.gutter * 2 - GAP) / 2;
  const empty = !loading && products.length === 0;

  return (
    <View>
      <SectionHeader title="Browse marketplace" actionLabel={empty ? undefined : "See all"} onAction={onExplore} />
      {empty ? (
        <View style={styles.empty}>
          <EmptyState icon="hanger" title="No products yet" description="Verified pieces from other sellers show up here." />
          <OutlinePillButton label="Browse Explore" icon="search" onPress={onExplore} style={styles.cta} />
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {loading
              ? Array.from({ length: PREVIEW }, (_, i) => <ProductGridCardSkeleton key={i} width={cardWidth} />)
              : products.map((product) => (
                  <ProductGridCard
                    key={product.id}
                    width={cardWidth}
                    title={product.title}
                    brand={cardBrandName(product)}
                    price={product.price}
                    discount={productDiscount(product.details, product.price)}
                    offerProduct={product}
                    imageUri={productImageUri(product)}
                    condition={product.condition}
                    sellerHandle={product.store?.store_username}
                    onPress={() => onOpenProduct(product)}
                  />
                ))}
          </View>
          {loading ? null : (
            <View style={styles.more}>
              <OutlinePillButton label="Explore all products" onPress={onExplore} />
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: GAP,
    rowGap: 20,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
  },
  more: { paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  empty: { gap: spacing.md, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  cta: { alignSelf: "center" },
});

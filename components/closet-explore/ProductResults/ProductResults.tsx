import { ProductGridCard, ProductGridCardSkeleton, ResultSummary } from "@/components/_atomic/molecules";
import { RequestEmptyState } from "@/components/buyer-requests/RequestEmptyState";
import { colors, spacing } from "@/constants/tokens";
import { usePagedList } from "@/hooks/usePagedList";
import { cardBrandName } from "@/lib/brands";
import { reportSearchResults, reportSearchResultSelected } from "@/lib/analytics/search";
import { searchProducts } from "@/lib/explore-search";
import { productImageUri } from "@/lib/home-feed";
import { productDiscount } from "@/lib/product-discount";
import { isNearEnd } from "@/lib/scroll-helpers";
import { rankBySize } from "@/lib/size-preference";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { FilterChipRow } from "../FilterChipRow";
import type { ProductResultsProps } from "./ProductResults.types";

const PAGE_SIZE = 20;
const GAP = 12;

/**
 * Products tab: filters, result count with Save search, and a 2-column grid.
 * Stores have their own tab. No finds offers to make a request for what they
 * searched.
 */
export function ProductResults(props: ProductResultsProps) {
  const { search, size, bottomPadding } = props;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.gutter * 2 - GAP) / 2;
  const key = JSON.stringify(search);

  const fetchProducts = useCallback((offset: number, limit: number) => searchProducts(search, offset, limit), [search]);
  const products = usePagedList<ProductWithStore>(`products:${key}`, fetchProducts, PAGE_SIZE);

  const ranked = search.filters.sizeFirst && size ? rankBySize(products.items, size) : products.items;
  const nothingFound = !products.loading && ranked.length === 0;

  // A search that starts on this tab is reported here; one that started on
  // All already was (lib/analytics/search.ts reports a term once).
  useEffect(() => {
    // A failed request isn't a search that found nothing.
    if (products.loading || products.failed) return;
    reportSearchResults({
      query: search.query,
      scope: "products",
      resultCount: products.count,
      category: search.category ?? search.filters.department,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products.loading, products.failed, key]);

  return (
    <>
      <FilterChipRow filters={search.filters} onOpenFilters={props.onOpenFilters} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={200}
        onScroll={(event) => isNearEnd(event) && products.loadMore()}
        refreshControl={<RefreshControl refreshing={products.refreshing} onRefresh={products.refresh} tintColor={colors.ink} />}
      >
        <ResultSummary
          text={products.loading ? "Searching…" : `${products.count.toLocaleString()} finds for "${search.query}"`}
          actionLabel={props.isSearchSaved ? "Saved" : "Save search"}
          actionIcon={props.isSearchSaved ? "check" : "bell"}
          onAction={props.onToggleSaveSearch}
        />
        {nothingFound ? (
          <RequestEmptyState
            source="app_explore_empty"
            title={`No finds for "${search.query}"`}
            description="Try another word or fewer filters."
            query={search.query}
            category={search.category}
          />
        ) : (
          <View style={styles.grid}>
            {products.loading
              ? Array.from({ length: 4 }, (_, i) => <ProductGridCardSkeleton key={i} width={cardWidth} />)
              : ranked.map((product, index) => (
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
                    saved={props.isSaved(product.id)}
                    onToggleSave={() => props.onToggleSave(product.id, product)}
                    onPress={() => {
                      reportSearchResultSelected({
                        query: search.query,
                        scope: "products",
                        resultType: "product",
                        itemId: product.id,
                        position: index + 1,
                        category: product.category,
                      });
                      router.push(`/product/${product.id}` as never);
                    }}
                  />
                ))}
          </View>
        )}
        {products.loadingMore ? <ActivityIndicator style={styles.footer} color={colors.ink} /> : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: GAP,
    rowGap: 20,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
  },
  footer: { paddingVertical: 20 },
});

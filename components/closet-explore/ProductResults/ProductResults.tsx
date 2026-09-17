import { EmptyState, ProductGridCard, ProductGridCardSkeleton, ResultSummary } from "@/components/_atomic/molecules";
import { colors, spacing } from "@/constants/tokens";
import { usePagedList } from "@/hooks/usePagedList";
import { searchProducts, searchStores, type ExploreStore } from "@/lib/explore-search";
import { productImageUri } from "@/lib/home-feed";
import { isNearEnd } from "@/lib/scroll-helpers";
import { rankBySize } from "@/lib/size-preference";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import React, { useCallback } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { FilterChipRow } from "../FilterChipRow";
import { StoreRow } from "../StoreRow";
import type { ProductResultsProps } from "./ProductResults.types";

const PAGE_SIZE = 20;
const GAP = 12;

/** Products tab: filters, result count with Save search, a 2-column grid, and the top matching store. */
export function ProductResults(props: ProductResultsProps) {
  const { search, size, viewerId, bottomPadding } = props;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.gutter * 2 - GAP) / 2;
  const key = JSON.stringify(search);

  const fetchProducts = useCallback((offset: number, limit: number) => searchProducts(search, offset, limit), [search]);
  const fetchStore = useCallback(
    (offset: number, limit: number) => searchStores(search.query, offset, limit, viewerId),
    [search.query, viewerId],
  );
  const products = usePagedList<ProductWithStore>(`products:${key}`, fetchProducts, PAGE_SIZE);
  const topStore = usePagedList<ExploreStore>(`top-store:${search.query}`, fetchStore, 1).items[0];

  const ranked = search.filters.sizeFirst && size ? rankBySize(products.items, size) : products.items;
  const cards = ranked.map((product) => (
    <ProductGridCard
      key={product.id}
      width={cardWidth}
      title={product.title}
      price={product.price}
      imageUri={productImageUri(product)}
      condition={product.condition}
      sellerHandle={product.store?.store_username}
      saved={props.isSaved(product.id)}
      onToggleSave={() => props.onToggleSave(product.id)}
      onPress={() => router.push(`/product/${product.id}` as never)}
    />
  ));
  const store = topStore ? (
    <View key="top-store" style={styles.storeSlot}>
      <StoreRow
        store={topStore}
        following={props.isFollowing(topStore.id)}
        onToggleFollow={() => props.onToggleFollow(topStore.id)}
        onPress={() => props.onPressStore(topStore)}
      />
    </View>
  ) : null;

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
        {!products.loading && ranked.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState title={`No finds for "${search.query}"`} description="Try another word or fewer filters." />
            {store ? <View style={styles.emptyStore}>{store}</View> : null}
          </View>
        ) : (
          <View style={styles.grid}>
            {products.loading
              ? Array.from({ length: 4 }, (_, i) => <ProductGridCardSkeleton key={i} width={cardWidth} />)
              : [...cards.slice(0, 2), store, ...cards.slice(2)]}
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
  emptyWrap: { flexGrow: 1, justifyContent: "center" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: GAP,
    rowGap: 20,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
  },
  storeSlot: { width: "100%" },
  emptyStore: { paddingTop: 8, paddingHorizontal: spacing.gutter },
  footer: { paddingVertical: 20 },
});

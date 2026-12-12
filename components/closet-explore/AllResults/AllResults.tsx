import { ProductGridCard, ProductGridCardSkeleton, SectionHeader } from "@/components/_atomic/molecules";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { RequestEmptyState } from "@/components/buyer-requests/RequestEmptyState";
import { ReelsRailSection } from "@/components/buyer-home/ReelsRailSection";
import { colors, radius, spacing } from "@/constants/tokens";
import { usePagedList } from "@/hooks/usePagedList";
import { useReelFeed } from "@/hooks/useReelFeed";
import { cardBrandName } from "@/lib/brands";
import { reportSearchResults, reportSearchResultSelected } from "@/lib/analytics/search";
import { searchProducts, searchStores, type ExploreStore } from "@/lib/explore-search";
import { productImageUri, toHomeReels } from "@/lib/home-feed";
import { productDiscount } from "@/lib/product-discount";
import { rankBySize } from "@/lib/size-preference";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect } from "react";
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { StoreRow } from "../StoreRow";
import type { AllResultsProps } from "./AllResults.types";

const PRODUCT_COUNT = 4;
const STORE_COUNT = 3;
const GAP = 12;

/**
 * All tab: the top of every results tab in one scroll — products, then stores
 * and closets, then reels — each with "See all" to its own tab. A section with
 * no matches drops out; the empty state, with its offer to make a request,
 * shows only when all three do.
 */
export function AllResults(props: AllResultsProps) {
  const { search, size, viewerId, onSeeAll, bottomPadding } = props;
  const { query } = search;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.gutter * 2 - GAP) / 2;
  const key = JSON.stringify(search);

  const fetchProducts = useCallback((offset: number, limit: number) => searchProducts(search, offset, limit), [search]);
  const fetchStores = useCallback(
    (offset: number, limit: number) => searchStores(query, offset, limit, viewerId),
    [query, viewerId],
  );
  const products = usePagedList<ProductWithStore>(`all-products:${key}`, fetchProducts, PRODUCT_COUNT);
  const stores = usePagedList<ExploreStore>(`all-stores:${query}:${viewerId}`, fetchStores, STORE_COUNT);
  const reels = useReelFeed({ scope: "search", query });

  const ranked = search.filters.sizeFirst && size ? rankBySize(products.items, size) : products.items;
  const showProducts = products.loading || ranked.length > 0;
  const showStores = stores.loading || stores.items.length > 0;
  const nothingFound = !showProducts && !showStores && !reels.loading && reels.reels.length === 0;

  // Once every section has loaded: search_performed with the total, and
  // search_no_results when it's zero (lib/analytics/search.ts dedupes).
  const allLoaded = !products.loading && !stores.loading && !reels.loading;
  // A failed request isn't a search that found nothing.
  const failed = products.failed || stores.failed;
  useEffect(() => {
    if (!allLoaded || failed) return;
    reportSearchResults({
      query,
      scope: "all",
      resultCount: products.count + stores.count + reels.reels.length,
      category: search.filters.department,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allLoaded, failed, query]);

  const refresh = () => {
    void products.refresh();
    void stores.refresh();
    void reels.refresh();
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={products.refreshing || stores.refreshing} onRefresh={refresh} tintColor={colors.ink} />
      }
    >
      {nothingFound ? (
        <RequestEmptyState
          source="app_explore_empty"
          title={`No results for "${query}"`}
          description="Try another word, a store name or @handle."
          query={query}
        />
      ) : (
        <>
          {showProducts ? (
            <View>
              <SectionHeader
                title="Products"
                detail={products.loading ? undefined : products.count.toLocaleString()}
                actionLabel="See all"
                onAction={() => onSeeAll("products")}
              />
              <View style={styles.grid}>
                {products.loading
                  ? Array.from({ length: PRODUCT_COUNT }, (_, i) => <ProductGridCardSkeleton key={i} width={cardWidth} />)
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
                            query,
                            scope: "all",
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
            </View>
          ) : null}

          {showStores ? (
            <View>
              <SectionHeader
                title="Stores"
                detail={stores.loading ? undefined : stores.count.toLocaleString()}
                actionLabel="See all"
                onAction={() => onSeeAll("stores")}
              />
              <View style={styles.stores}>
                {stores.loading
                  ? Array.from({ length: STORE_COUNT }, (_, i) => (
                      <SkeletonLoader key={i} height={78} borderRadius={radius.card} />
                    ))
                  : stores.items.map((store, index) => (
                      <StoreRow
                        key={store.id}
                        store={store}
                        following={props.isFollowing(store.id)}
                        onToggleFollow={() => props.onToggleFollow(store.id)}
                        onPress={() => {
                          reportSearchResultSelected({
                            query,
                            scope: "all",
                            resultType: "store",
                            itemId: store.id,
                            position: index + 1,
                          });
                          props.onPressStore(store);
                        }}
                      />
                    ))}
              </View>
            </View>
          ) : null}

          {/* Hides itself once loaded with no matches. */}
          <ReelsRailSection
            title="Reels"
            actionLabel="See all"
            onAction={() => onSeeAll("reels")}
            reels={toHomeReels(reels.reels)}
            loading={reels.loading}
            onPressReel={(reel) =>
              router.push(`/reel/${reel.id}?source=search&q=${encodeURIComponent(query)}` as never)
            }
          />
        </>
      )}
    </ScrollView>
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
  stores: { gap: 12, paddingTop: 12, paddingHorizontal: spacing.gutter },
});

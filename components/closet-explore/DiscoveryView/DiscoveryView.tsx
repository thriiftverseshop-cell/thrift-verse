import { EmptyState } from "@/components/_atomic/molecules";
import { colors } from "@/constants/tokens";
import { usePagedList } from "@/hooks/usePagedList";
import { useReelFeed } from "@/hooks/useReelFeed";
import { DEFAULT_FILTERS } from "@/lib/explore-filters";
import { searchProducts } from "@/lib/explore-search";
import { isNearEnd } from "@/lib/scroll-helpers";
import { productInPickedCategories } from "@/lib/shopping-preferences";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { CategoryChipRow } from "../CategoryChipRow";
import { PicksChipRow } from "../PicksChipRow";
import { ProductMasonry } from "../ProductMasonry";
import type { DiscoveryViewProps } from "./DiscoveryView.types";

const PAGE_SIZE = 20;

/**
 * Explore before a search: category chips over an endless staggered mosaic of
 * listings, with reels mixed in. Opened with the buyer's picks, their chips
 * replace the category row and narrow the mosaic until removed.
 */
export function DiscoveryView({
  category,
  onSelectCategory,
  picks,
  onChangePicks,
  isSaved,
  onToggleSave,
  bottomPadding,
  header,
}: DiscoveryViewProps) {
  const router = useRouter();

  // Picks win over a category: the category row isn't showing while they are.
  const fetchPage = useCallback(
    (offset: number, limit: number) =>
      searchProducts(
        { query: "", category: picks ? null : category, filters: DEFAULT_FILTERS, picks },
        offset,
        limit,
      ),
    [category, picks],
  );
  const listKey = picks ? `discovery:picks:${JSON.stringify(picks)}` : `discovery:${category}`;
  const list = usePagedList<ProductWithStore>(listKey, fetchPage, PAGE_SIZE);
  const reelFeed = useReelFeed({ scope: "for_you" });
  // A reel has no category of its own; it belongs to its tagged items' categories.
  const reels = picks
    ? reelFeed.reels.filter((reel) => reel.products.some((product) => productInPickedCategories(product, picks)))
    : category
      ? reelFeed.reels.filter((reel) => reel.products.some((product) => product.category === category))
      : reelFeed.reels;

  const loadMore = () => {
    list.loadMore();
    reelFeed.loadMore();
  };
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([list.refresh(), reelFeed.refresh()]);
    setRefreshing(false);
  };

  return (
    <>
      {picks ? (
        <PicksChipRow picks={picks} onChange={onChangePicks} />
      ) : (
        <CategoryChipRow selected={category} onSelect={onSelectCategory} />
      )}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={200}
        onScroll={(event) => isNearEnd(event) && loadMore()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      >
        {header}
        {!list.loading && list.items.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              title="Nothing here yet"
              description={
                picks
                  ? "Nothing matches your picks right now. Remove a chip to see more."
                  : category
                    ? `No ${category.toLowerCase()} listed right now.`
                    : "New finds show up here as closets list them."
              }
            />
          </View>
        ) : (
          <ProductMasonry
            products={list.items}
            reels={reels}
            // The first load waits for reels too, so they don't land later and reshuffle the columns.
            loading={list.loading || (reelFeed.loading && !refreshing)}
            onPressProduct={(product) => router.push(`/product/${product.id}` as never)}
            onPressReel={(reel) => router.push(`/reel/${reel.id}?source=for_you` as never)}
            isSaved={isSaved}
            onToggleSave={onToggleSave}
          />
        )}
        {list.loadingMore ? (
          <View style={styles.footer}>
            <ActivityIndicator color={colors.ink} />
          </View>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  emptyWrap: { flexGrow: 1, justifyContent: "center" },
  footer: { paddingVertical: 20 },
});

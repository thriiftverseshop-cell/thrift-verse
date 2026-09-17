import { EmptyState } from "@/components/_atomic/molecules";
import { colors } from "@/constants/tokens";
import { usePagedList } from "@/hooks/usePagedList";
import { DEFAULT_FILTERS } from "@/lib/explore-filters";
import { searchProducts } from "@/lib/explore-search";
import { isNearEnd } from "@/lib/scroll-helpers";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import React, { useCallback } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { CategoryChipRow } from "../CategoryChipRow";
import { ProductMasonry } from "../ProductMasonry";
import type { DiscoveryViewProps } from "./DiscoveryView.types";

const PAGE_SIZE = 20;

/** Explore before a search: category chips over an endless staggered mosaic of listings. */
export function DiscoveryView({ category, onSelectCategory, isSaved, onToggleSave, bottomPadding }: DiscoveryViewProps) {
  const router = useRouter();

  const fetchPage = useCallback(
    (offset: number, limit: number) =>
      searchProducts({ query: "", category, filters: DEFAULT_FILTERS }, offset, limit),
    [category],
  );
  const list = usePagedList<ProductWithStore>(`discovery:${category}`, fetchPage, PAGE_SIZE);

  return (
    <>
      <CategoryChipRow selected={category} onSelect={onSelectCategory} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={200}
        onScroll={(event) => isNearEnd(event) && list.loadMore()}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={colors.ink} />}
      >
        {!list.loading && list.items.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              title="Nothing here yet"
              description={category ? `No ${category.toLowerCase()} listed right now.` : "New finds show up here as closets list them."}
            />
          </View>
        ) : (
          <ProductMasonry
            products={list.items}
            loading={list.loading}
            onPressProduct={(product) => router.push(`/product/${product.id}` as never)}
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

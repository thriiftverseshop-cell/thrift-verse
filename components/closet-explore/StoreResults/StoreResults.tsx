import { EmptyState, ResultSummary } from "@/components/_atomic/molecules";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { colors, radius, spacing } from "@/constants/tokens";
import { usePagedList } from "@/hooks/usePagedList";
import { searchStores, type ExploreStore } from "@/lib/explore-search";
import React, { useCallback } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { StoreRow } from "../StoreRow";
import type { StoreResultsProps } from "./StoreResults.types";

const PAGE_SIZE = 20;
const SKELETON_ROWS = 4;

/** Stores tab: count line, then stores and closets matching the search, with Follow. */
export function StoreResults({
  query,
  viewerId,
  isFollowing,
  onToggleFollow,
  onPressStore,
  bottomPadding,
}: StoreResultsProps) {
  const fetchPage = useCallback(
    (offset: number, limit: number) => searchStores(query, offset, limit, viewerId),
    [query, viewerId],
  );
  const list = usePagedList<ExploreStore>(`stores:${query}:${viewerId}`, fetchPage, PAGE_SIZE);
  const summary = list.loading ? "Searching…" : `${list.count.toLocaleString()} stores & closets for "${query}"`;

  return (
    <FlatList
      data={list.loading ? [] : list.items}
      keyExtractor={(store) => store.id}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.4}
      refreshing={list.refreshing}
      onRefresh={list.refresh}
      ListHeaderComponent={<ResultSummary text={summary} />}
      renderItem={({ item }) => (
        <View style={styles.item}>
          <StoreRow
            store={item}
            following={isFollowing(item.id)}
            onToggleFollow={() => onToggleFollow(item.id)}
            onPress={() => onPressStore(item)}
          />
        </View>
      )}
      ListEmptyComponent={
        list.loading ? (
          <View style={[styles.item, styles.skeletons]}>
            {Array.from({ length: SKELETON_ROWS }, (_, i) => (
              <SkeletonLoader key={i} height={78} borderRadius={radius.card} />
            ))}
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <EmptyState title={`No stores for "${query}"`} description="Try a store name or @handle." />
          </View>
        )
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator style={styles.footer} color={colors.ink} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 12 },
  emptyWrap: { flexGrow: 1, justifyContent: "center" },
  item: { paddingHorizontal: spacing.gutter },
  skeletons: { gap: 12 },
  footer: { paddingVertical: 20 },
});

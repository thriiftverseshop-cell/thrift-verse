import { EmptyState, ReelGridCard } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useOpenTab } from "@/hooks/useOpenTab";
import { useReelFeed } from "@/hooks/useReelFeed";
import { reportSearchResults, reportSearchResultSelected } from "@/lib/analytics/search";
import { isNearEnd } from "@/lib/scroll-helpers";
import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import type { ReelResultsProps } from "./ReelResults.types";

const COLUMN_GAP = 10;

/**
 * Explore → Reels (Flow 04 V7 / B2c): a 9:13 grid of reels matching the search,
 * by caption or by the title of a tagged item.
 *
 * Reels search misses often while the library is young, so the empty state
 * hands over the tab that won't instead of a vague "try something else".
 */
export function ReelResults({ query, onSeeProducts }: ReelResultsProps) {
  const router = useRouter();
  // From /browse (Seller view) the Reels tab lives under the tabs already open.
  const openTab = useOpenTab();
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.gutter * 2 - COLUMN_GAP) / 2;
  const feed = useReelFeed({ scope: "search", query });

  // A search that starts on this tab (lib/analytics/search.ts reports a term once).
  useEffect(() => {
    if (!feed.loading) reportSearchResults({ query, scope: "reels", resultCount: feed.reels.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed.loading, query]);

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={200}
      onScroll={(event) => isNearEnd(event) && feed.loadMore()}
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={feed.refresh} tintColor={colors.ink} />
      }
    >
      {feed.loading ? (
        <ActivityIndicator style={styles.loading} color={colors.ink} />
      ) : feed.reels.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon="video"
            title={`No reels for "${query}"`}
            description="Reels are new, so most listings don't have one yet — the Products tab is the fuller shelf."
          />
          <View style={styles.emptyActions}>
            {onSeeProducts ? (
              <Button label="See products instead" onPress={onSeeProducts} />
            ) : null}
            <Button
              label="Watch all reels"
              variant="secondary"
              onPress={() => openTab("/(tabs)/reels")}
            />
          </View>
        </View>
      ) : (
        <>
          <Typography variation="caption" style={styles.count}>
            {feed.reels.length}
            {feed.exhausted ? "" : "+"} reels tagged &quot;{query}&quot;
          </Typography>
          <View style={styles.grid}>
            {feed.reels.map((reel, index) => (
              <ReelGridCard
                key={reel.id}
                width={cardWidth}
                thumbnailUri={reel.thumbnailUrl}
                views={reel.viewCount}
                price={reel.products[0]?.price}
                durationMs={reel.durationMs}
                onPress={() => {
                  reportSearchResultSelected({
                    query,
                    scope: "reels",
                    resultType: "reel",
                    itemId: reel.id,
                    position: index + 1,
                  });
                  router.push(
                    `/reel/${reel.id}?source=search&q=${encodeURIComponent(query)}` as never
                  );
                }}
              />
            ))}
          </View>
          {feed.loadingMore ? <ActivityIndicator style={styles.loading} color={colors.ink} /> : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 140 },
  loading: { paddingVertical: spacing.lg },
  count: {
    color: colors.inkFaint,
    fontFamily: fonts.medium,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: COLUMN_GAP,
    rowGap: 12,
    paddingHorizontal: spacing.gutter,
    paddingTop: 10,
  },
  empty: { paddingTop: spacing.lg },
  emptyActions: { gap: 9, paddingHorizontal: spacing.gutter, paddingTop: spacing.md },
});

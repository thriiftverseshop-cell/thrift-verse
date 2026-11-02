import { REEL_VIEWABILITY, useReelPlayback } from "@/hooks/useReelPlayback";
import type { Reel } from "@/lib/types/reels";
import React, { useCallback, useState } from "react";
import {
  FlatList,
  StyleSheet,
  View,
  type ListRenderItemInfo,
  type ListViewToken,
} from "react-native";
import { ReelItem } from "../ReelItem";
import type { ReelPagerProps } from "./ReelPager.types";

/**
 * The vertical swipe feed (Flow 04 V1).
 *
 * The window is deliberately tiny — three cells — because each mounted cell can
 * hold a video player, and Android phones run out of hardware decoders long
 * before FlatList's default window of 21 would be reached.
 */
export function ReelPager({
  reels,
  height,
  topInset,
  bottomInset,
  showCommentBar = true,
  sheetOpen,
  commentsReelId,
  commentsProgress,
  commentsSheetHeight,
  initialIndex = 0,
  followedIds,
  savedIds,
  onEndReached,
  onIndexChange,
  onWatched,
  onLike,
  onComments,
  onShare,
  onSave,
  onMore,
  onOpenAuthor,
  onFollow,
  onOpenDetails,
  onOpenProduct,
  onSeeSimilar,
  ListFooterComponent,
}: ReelPagerProps) {
  const playback = useReelPlayback(sheetOpen);
  // One mute choice for the session, not per reel: nobody wants to tap it twice.
  const [muted, setMuted] = useState(true);
  // The reel the viewer tapped to pause. Swiping on clears it, so coming back
  // to a reel finds it playing again, as TikTok does.
  const [pausedId, setPausedId] = useState<string | null>(null);

  const active = playback.activeIndex;
  const handleViewable = useCallback(
    (info: { viewableItems: ListViewToken[] }) => {
      playback.onViewableItemsChanged(info as never);
      const onScreen = info.viewableItems[0]?.item?.id;
      setPausedId((current) => (current === onScreen ? current : null));
      const index = info.viewableItems[0]?.index;
      if (index != null) onIndexChange?.(index);
    },
    [onIndexChange, playback]
  );

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Reel>) => (
      <ReelItem
        reel={item}
        height={height}
        topInset={topInset}
        bottomInset={bottomInset}
        showCommentBar={showCommentBar}
        mounted={playback.shouldMount(index)}
        playing={playback.canPlay && index === active && item.id !== pausedId}
        paused={index === active && item.id === pausedId}
        muted={muted}
        commentsProgress={item.id === commentsReelId ? commentsProgress : undefined}
        commentsSheetHeight={commentsSheetHeight}
        following={followedIds.includes(item.userId)}
        saved={savedIds.includes(item.products[0]?.id ?? "")}
        onToggleMute={() => setMuted((current) => !current)}
        onTogglePause={() => setPausedId((current) => (current === item.id ? null : item.id))}
        onWatched={() => onWatched(item)}
        onLike={() => onLike(item)}
        onComments={() => onComments(item)}
        onShare={() => onShare(item)}
        onSave={() => onSave(item)}
        onMore={() => onMore(item)}
        onOpenAuthor={() => onOpenAuthor(item)}
        onFollow={() => onFollow(item)}
        onOpenDetails={() => onOpenDetails(item)}
        onOpenProduct={(product) => onOpenProduct(item, product)}
        onSeeSimilar={(product) => onSeeSimilar(item, product)}
      />
    ),
    [
      active,
      bottomInset,
      commentsProgress,
      commentsReelId,
      commentsSheetHeight,
      topInset,
      followedIds,
      height,
      muted,
      onComments,
      onFollow,
      onLike,
      onMore,
      onOpenAuthor,
      onOpenDetails,
      onOpenProduct,
      onSave,
      onSeeSimilar,
      onShare,
      onWatched,
      pausedId,
      playback,
      savedIds,
    ]
  );

  return (
    <View style={styles.wrap}>
      <FlatList
        data={reels}
        keyExtractor={(reel) => reel.id}
        renderItem={renderItem}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        initialScrollIndex={initialIndex}
        // Every cell is exactly the viewport, so the offsets are arithmetic.
        getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
        initialNumToRender={1}
        windowSize={3}
        maxToRenderPerBatch={2}
        removeClippedSubviews
        onViewableItemsChanged={handleViewable}
        viewabilityConfig={REEL_VIEWABILITY}
        onEndReached={onEndReached}
        onEndReachedThreshold={1.5}
        ListFooterComponent={ListFooterComponent ?? undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
});

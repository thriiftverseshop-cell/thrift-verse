import { LineIcon } from "@/components/_atomic/atoms";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { CLOSET_TAB_BAR_HEIGHT } from "@/components/navigation/ClosetTabBar";
import {
  ReelCommentsSheet,
  ReelInfoSheet,
  ReelOptionsSheet,
  ReelPager,
  ReelReportSheet,
} from "@/components/reel-player";
import { ReelPickerSheets } from "@/components/reel-create";
import { colors, spacing } from "@/constants/tokens";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { useReelActions } from "@/hooks/useReelActions";
import { useReelCommentsPanel } from "@/hooks/useReelCommentsPanel";
import { useReelFeed } from "@/hooks/useReelFeed";
import { useReelPicker } from "@/hooks/useReelPicker";
import { authorNoun, CLOSET_FEED_COPY } from "@/lib/reel-copy";
import type { Reel } from "@/lib/types/reels";
import type { ReelsFeedScreenProps } from "./ReelsFeedScreen.types";
import { fetchReel } from "@/lib/reels";
import { useIsFocused, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StatusBar, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ReelFeedState } from "../ReelFeedStates";
import { ReelFeedTabs } from "../ReelFeedTabs";
import { ReelsFeedEmpty } from "../ReelsFeedEmpty";

type FeedTab = "following" | "for_you";

const TABS: { value: FeedTab; label: string }[] = [
  { value: "following", label: "Following" },
  { value: "for_you", label: "For You" },
];

/**
 * The Reels tab (Flow 04 V1, V4, V5): For You and Following, with the empty
 * states that carry the feature while Nepal's closets post their first reels.
 * Seller view passes its own `copy` and a Studio button as `headerLeft`.
 *
 * Laid out like TikTok: the video runs edge to edge under the status bar, with
 * Following / For You centred over it and search out on the right.
 */
export function ReelsFeedScreen({ startId, copy = CLOSET_FEED_COPY, headerLeft }: ReelsFeedScreenProps) {
  const router = useRouter();
  const openExplore = useOpenExplore();
  // "Post the first reel" starts at the gallery; pushing /reel/new with no
  // video leaves the posting screen preparing for ever.
  const picker = useReelPicker();
  // Tab screens stay mounted and the last mounted <StatusBar> wins, so the
  // light icons have to be given up when this tab loses focus — otherwise they
  // stay white over the white Home and Profile tabs.
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [tab, setTab] = useState<FeedTab>("for_you");
  const actions = useReelActions();
  const comments = useReelCommentsPanel();
  // The reel the viewer tapped elsewhere, played first and then left in place
  // so the endless feed continues underneath it.
  const [startReel, setStartReel] = useState<Reel | null>(null);
  const [reportReelTarget, setReportReelTarget] = useState<Reel | null>(null);
  const [optionsReel, setOptionsReel] = useState<Reel | null>(null);

  // The server works out whom you follow (048), so the Following feed isn't
  // keyed on the follow list — a follow tapped mid-reel no longer reloads the
  // feed out from under you. Switching back to the tab picks up new follows.
  const feed = useReelFeed({ scope: tab === "for_you" ? "for_you" : "following" });

  useEffect(() => {
    if (!startId) return;
    let active = true;
    fetchReel(startId).then((reel) => {
      if (active && reel) setStartReel(reel);
    });
    return () => {
      active = false;
    };
  }, [startId]);

  // Derived, not cleared in the effect: a stale reel from a previous tap is
  // ignored by id rather than unset, which would be a setState in an effect.
  const leadReel = startReel && startReel.id === startId ? startReel : null;

  // The tapped reel leads; For You fills in behind it, minus any duplicate.
  const reels =
    leadReel && tab === "for_you"
      ? [leadReel, ...feed.reels.filter((reel) => reel.id !== leadReel.id)]
      : feed.reels;

  // Full bleed: a cell is the whole window, status bar included.
  const cellHeight = height;
  // The tab bar floats at max(insets.bottom, spacing.md) — it keeps a 16pt gap
  // even on a phone that reports no bottom inset, so mirroring that is the only
  // way the comment row clears it on Android as well as iOS.
  const bottomInset = CLOSET_TAB_BAR_HEIGHT + Math.max(insets.bottom, spacing.md) + 14;
  // The video starts under the status bar, so this is where it parks when the
  // comments panel shrinks it.
  const topInset = insets.top;
  const showPager = !feed.loading && reels.length > 0;

  // The shrunk reel parks where this row sits, so the row bows out for it.
  const commentsProgress = comments.progress;
  const tabsStyle = useAnimatedStyle(() => ({ opacity: 1 - commentsProgress.get() }));

  // TikTok's search is its own page with the keyboard up; this lands on
  // Explore's search with the Reels results tab already chosen.
  const openSearch = () => router.push(`/browse?openedAt=${Date.now()}&tab=reels&focus=1` as never);

  return (
    // The empty and loading states aren't video, so they keep clear of the
    // status bar; only the pager runs underneath it.
    <View style={[styles.screen, !showPager && { paddingTop: insets.top }]}>
      {isFocused ? <StatusBar barStyle="light-content" backgroundColor="transparent" translucent /> : null}

      <Animated.View style={[styles.tabs, { top: insets.top }, tabsStyle]}>
        <ReelFeedTabs tabs={TABS} value={tab} onChange={setTab} />
        {headerLeft ? <View style={[styles.side, styles.sideLeft]}>{headerLeft}</View> : null}
        <View style={[styles.side, styles.sideRight]}>
          <Pressable onPress={openSearch} accessibilityRole="button" accessibilityLabel="Search reels" hitSlop={10}>
            <View style={styles.searchIcon}>
              <LineIcon name="search" size={25} color={colors.white} strokeWidth={2.2} />
            </View>
          </Pressable>
        </View>
      </Animated.View>

      {feed.loading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={colors.white} />
        </View>
      ) : reels.length === 0 ? (
        <ReelsFeedEmpty
          failed={feed.failed}
          tab={tab}
          followsReady={actions.followsReady}
          hasFollows={actions.followedIds.length > 0}
          isSignedIn={actions.isSignedIn}
          copy={copy}
          onRetry={feed.refresh}
          onSwitchTab={() => setTab("for_you")}
          onExplore={() => openExplore()}
          onPostFirst={picker.pick}
        />
      ) : (
        <ReelPager
          reels={reels}
          height={cellHeight}
          topInset={topInset}
          bottomInset={bottomInset}
          // The rail's comment button is the way in here; the row under the
          // card would only crowd the tab bar.
          showCommentBar={false}
          sheetOpen={
            actions.infoReel !== null || reportReelTarget !== null || optionsReel !== null
          }
          commentsReelId={comments.reel?.id ?? null}
          commentsProgress={comments.progress}
          commentsSheetHeight={comments.sheetHeight}
          followedIds={actions.followedIds}
          savedIds={actions.savedIds}
          onEndReached={feed.loadMore}
          onWatched={(reel) => feed.markViewed(reel.id)}
          onLike={(reel) => actions.requireAccount(() => void feed.toggleLike(reel.id))}
          onComments={comments.open}
          onShare={(reel) => void actions.share(reel)}
          onSave={actions.saveFirstProduct}
          onMore={setOptionsReel}
          onOpenAuthor={actions.openAuthor}
          onFollow={actions.toggleFollow}
          onOpenDetails={actions.openInfo}
          onOpenProduct={(reel, product) => {
            feed.markProductTap(reel.id, product.id);
            actions.openProduct(reel, product);
          }}
          onSeeSimilar={actions.seeSimilar}
          ListFooterComponent={
            feed.exhausted ? (
              <View style={{ height: cellHeight }}>
                <ReelFeedState
                  icon="check"
                  accent
                  title="You're all caught up"
                  body={`That's every reel posted since you last looked — ${reels.length} of them. New ones land through the day.`}
                  primaryLabel="Browse Explore"
                  onPrimary={() => openExplore()}
                />
              </View>
            ) : null
          }
        />
      )}

      <ReelInfoSheet
        visible={actions.infoReel !== null}
        reel={actions.infoReel}
        following={actions.infoReel ? actions.followedIds.includes(actions.infoReel.userId) : false}
        onClose={actions.closeInfo}
        onOpenAuthor={() => {
          if (actions.infoReel) actions.openAuthor(actions.infoReel);
          actions.closeInfo();
        }}
        onFollow={() => actions.infoReel && actions.toggleFollow(actions.infoReel)}
        onOpenProduct={(product) => {
          if (!actions.infoReel) return;
          feed.markProductTap(actions.infoReel.id, product.id);
          actions.openProduct(actions.infoReel, product);
          actions.closeInfo();
        }}
        onSeeSimilar={(product) => {
          if (!actions.infoReel) return;
          actions.seeSimilar(actions.infoReel, product);
          actions.closeInfo();
        }}
        onReport={() => {
          const target = actions.infoReel;
          actions.closeInfo();
          if (target) actions.requireAccount(() => setReportReelTarget(target));
        }}
      />

      <ReelOptionsSheet
        visible={optionsReel !== null}
        isMine={Boolean(optionsReel?.isMine)}
        author={optionsReel?.author}
        onOpenDetails={() => {
          const target = optionsReel;
          setOptionsReel(null);
          if (target) router.push(`/reel/${target.id}/details` as never);
        }}
        onClose={() => setOptionsReel(null)}
        onShare={() => {
          const target = optionsReel;
          setOptionsReel(null);
          if (target) void actions.share(target);
        }}
        onSeeCloset={() => {
          const target = optionsReel;
          setOptionsReel(null);
          if (target) actions.openAuthor(target);
        }}
        onReport={() => {
          const target = optionsReel;
          setOptionsReel(null);
          if (target) actions.requireAccount(() => setReportReelTarget(target));
        }}
      />

      <ReelCommentsSheet
        visible={comments.reel !== null}
        reelId={comments.reel?.id ?? null}
        reelOwnerId={comments.reel?.userId ?? null}
        ownerHandle={comments.reel?.author.username}
        ownerNoun={authorNoun(comments.reel?.author)}
        viewerIsOwner={Boolean(comments.reel?.isMine)}
        progress={comments.progress}
        sheetHeight={comments.sheetHeight}
        onClose={comments.close}
        onRequireAccount={() => actions.requireAccount(() => {})}
      />

      <ReelReportSheet
        visible={reportReelTarget !== null}
        reelId={reportReelTarget?.id ?? null}
        ownerHandle={reportReelTarget?.author.username}
        ownerNoun={authorNoun(reportReelTarget?.author)}
        onClose={() => setReportReelTarget(null)}
        onSent={() => setReportReelTarget(null)}
      />

      <ReelPickerSheets
        permissionDenied={picker.permissionDenied}
        onDismissPermission={picker.dismissPermission}
        rejection={picker.rejection}
        rejectedDurationMs={picker.rejectedDurationMs}
        onDismissRejection={picker.dismissRejection}
        onPickAgain={picker.pick}
      />

      <AuthPromptModal
        visible={actions.authPromptOpen}
        {...actions.authPrompt}
        returnTo="/(tabs)/reels"
        onClose={actions.closeAuthPrompt}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  // Sits over the first reel; the video runs full-bleed behind it.
  tabs: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 5,
    alignItems: "center",
  },
  // Level with the tab labels (not the whole row, which includes the
  // underline), out at the edges.
  side: { position: "absolute", top: 0, height: 36, justifyContent: "center" },
  sideLeft: { left: spacing.gutter },
  sideRight: { right: spacing.gutter },
  searchIcon: {
    shadowColor: colors.ink,
    shadowOpacity: 0.35,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  centre: { flex: 1, alignItems: "center", justifyContent: "center" },
});

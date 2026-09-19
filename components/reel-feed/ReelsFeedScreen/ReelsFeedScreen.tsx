import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { CLOSET_TAB_BAR_HEIGHT } from "@/components/navigation/ClosetTabBar";
import {
  ReelCommentsSheet,
  ReelInfoSheet,
  ReelOptionsSheet,
  ReelPager,
  ReelReportSheet,
} from "@/components/reel-player";
import { alpha, colors, spacing } from "@/constants/tokens";
import { REEL_AUTH_PROMPT, useReelActions } from "@/hooks/useReelActions";
import { useReelCommentsPanel } from "@/hooks/useReelCommentsPanel";
import { useReelFeed } from "@/hooks/useReelFeed";
import type { Reel } from "@/lib/types/reels";
import type { ReelsFeedScreenProps } from "./ReelsFeedScreen.types";
import { fetchReel } from "@/lib/reels";
import { useIsFocused, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StatusBar, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ReelFeedState } from "../ReelFeedStates";
import { ReelFeedTabs } from "../ReelFeedTabs";

type FeedTab = "following" | "for_you";

const TABS: { value: FeedTab; label: string }[] = [
  { value: "following", label: "Following" },
  { value: "for_you", label: "For You" },
];

/**
 * The Reels tab (Flow 04 V1, V4, V5): For You and Following, with the empty
 * states that carry the feature while Nepal's closets post their first reels.
 */
export function ReelsFeedScreen({ startId }: ReelsFeedScreenProps) {
  const router = useRouter();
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

  const feed = useReelFeed({
    scope: tab === "for_you" ? "for_you" : "following",
    userIds: tab === "following" ? actions.followedIds : undefined,
  });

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

  // The pager owns the whole screen, so a cell is the window minus the safe top.
  const cellHeight = height - insets.top;
  // The tab bar floats at max(insets.bottom, spacing.md) — it keeps a 16pt gap
  // even on a phone that reports no bottom inset, so mirroring that is the only
  // way the comment row clears it on Android as well as iOS.
  const bottomInset = CLOSET_TAB_BAR_HEIGHT + Math.max(insets.bottom, spacing.md) + 14;
  // The cell already starts under the status bar (the screen is padded), and
  // the sound disc sits level with the Following / For You row.
  const topInset = 0;

  // The shrunk reel parks where this row sits, so the row bows out for it.
  const commentsProgress = comments.progress;
  const tabsStyle = useAnimatedStyle(() => ({ opacity: 1 - commentsProgress.get() }));

  const emptyState = () => {
    if (feed.failed) {
      return (
        <ReelFeedState
          icon="refresh"
          title="You're offline"
          body="Reels need a connection. We'll bring you back to this one when you're online."
          primaryLabel="Try again"
          onPrimary={feed.refresh}
        />
      );
    }

    if (tab === "following") {
      return actions.followedIds.length === 0 ? (
        <ReelFeedState
          icon="user"
          title="Follow closets to fill this feed"
          body="Reels from closets you follow land here first — you'll see their drops before they hit For You."
          primaryLabel="Discover closets"
          onPrimary={() => router.push("/(tabs)/explore" as never)}
          secondaryLabel="Watch For You instead"
          onSecondary={() => setTab("for_you")}
        />
      ) : (
        <ReelFeedState
          icon="clock"
          title="Nothing new from your closets"
          body="The closets you follow haven't posted a reel yet. We'll put them here first when they do."
          primaryLabel="Watch For You"
          onPrimary={() => setTab("for_you")}
          secondaryLabel="Find more closets"
          onSecondary={() => router.push("/(tabs)/explore" as never)}
        />
      );
    }

    return (
      <ReelFeedState
        icon="play"
        title="Reels are just getting started"
        body="No closet near you has posted one yet. Post the first and every buyer opening this tab sees your items."
        primaryLabel={actions.isSignedIn ? "Post the first reel" : "Browse finds instead"}
        onPrimary={() =>
          actions.isSignedIn
            ? router.push("/reel/new" as never)
            : router.push("/(tabs)/explore" as never)
        }
        secondaryLabel={actions.isSignedIn ? "Browse finds instead" : undefined}
        onSecondary={actions.isSignedIn ? () => router.push("/(tabs)/explore" as never) : undefined}
      />
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {isFocused ? <StatusBar barStyle="light-content" backgroundColor={colors.ink} /> : null}

      <Animated.View style={[styles.tabs, tabsStyle]}>
        <ReelFeedTabs tabs={TABS} value={tab} onChange={setTab} />
      </Animated.View>

      {feed.loading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={colors.white} />
        </View>
      ) : reels.length === 0 ? (
        emptyState()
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
                  onPrimary={() => router.push("/(tabs)/explore" as never)}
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
        onClose={() => setReportReelTarget(null)}
        onSent={() => setReportReelTarget(null)}
      />

      <AuthPromptModal
        visible={actions.authPromptOpen}
        {...REEL_AUTH_PROMPT}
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
    top: 0,
    left: 0,
    right: 0,
    zIndex: 5,
    alignItems: "center",
    backgroundColor: alpha(colors.ink, 0.25),
  },
  centre: { flex: 1, alignItems: "center", justifyContent: "center" },
});

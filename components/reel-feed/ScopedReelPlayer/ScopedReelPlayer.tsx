import { LineIcon } from "@/components/_atomic/atoms";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import {
  ReelCommentsSheet,
  ReelInfoSheet,
  ReelOptionsSheet,
  ReelPager,
  ReelReportSheet,
} from "@/components/reel-player";
import { alpha, colors } from "@/constants/tokens";
import { REEL_AUTH_PROMPT, useReelActions } from "@/hooks/useReelActions";
import { useReelCommentsPanel } from "@/hooks/useReelCommentsPanel";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useOpenTab } from "@/hooks/useOpenTab";
import { useReelFeed } from "@/hooks/useReelFeed";
import { authorNoun, reelFeedCopy } from "@/lib/reel-copy";
import { fetchReel } from "@/lib/reels";
import type { Reel } from "@/lib/types/reels";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StatusBar, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ReelFeedState } from "../ReelFeedStates";
import type { ScopedReelPlayerProps } from "./ScopedReelPlayer.types";

/**
 * The player a grid tap, the Home rail, a search result or a shared link
 * opens (Flow 04 V1 / V6b).
 *
 * It keeps the list it came from: tapping the third reel in a closet's grid
 * starts on that reel and keeps swiping through the rest of that closet, not
 * off into For You. A link with no list of its own plays the single reel.
 */
export function ScopedReelPlayer({ reelId, scope, userIds, query }: ScopedReelPlayerProps) {
  const router = useRouter();
  const openTab = useOpenTab();
  // Seller view has its own Reels tab and wording; the closet layout keeps its.
  const copy = reelFeedCopy(useIsClosetLayout());
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const actions = useReelActions();
  const comments = useReelCommentsPanel();
  const [reportReelTarget, setReportReelTarget] = useState<Reel | null>(null);
  const [optionsReel, setOptionsReel] = useState<Reel | null>(null);
  const [single, setSingle] = useState<Reel | null>(null);
  const [missing, setMissing] = useState(false);

  // No scope: a deep link. One reel, fetched on its own.
  const scoped = scope !== undefined;
  const feed = useReelFeed({
    scope: scope ?? "for_you",
    userIds,
    query,
    enabled: scoped,
  });

  // Instagram's rule: tapping a reel in a closet keeps you in that closet. But
  // a closet with three reels shouldn't dead-end, so once its reels run out the
  // wider feed continues underneath — the context is kept, the scroll isn't cut.
  const more = useReelFeed({
    scope: "for_you",
    enabled: scoped && scope !== "for_you" && feed.exhausted,
  });

  useEffect(() => {
    if (scoped) return;
    let active = true;
    void (async () => {
      const reel = await fetchReel(reelId);
      if (!active) return;
      if (reel) setSingle(reel);
      else setMissing(true);
    })();
    return () => {
      active = false;
    };
  }, [reelId, scoped]);

  const extra = more.reels.filter((reel) => !feed.reels.some((seen) => seen.id === reel.id));
  const reels = scoped ? [...feed.reels, ...extra] : single ? [single] : [];

  /** Whichever feed owns this reel handles its like, so the count updates. */
  const feedFor = (reelId: string) =>
    feed.reels.some((reel) => reel.id === reelId) ? feed : more;
  const startIndex = Math.max(
    0,
    reels.findIndex((reel) => reel.id === reelId)
  );
  const loading = scoped ? feed.loading : !single && !missing;
  const cellHeight = height;

  if (loading) {
    return (
      <View style={styles.centre}>
        <StatusBar barStyle="light-content" backgroundColor={colors.ink} />
        <ActivityIndicator color={colors.white} />
      </View>
    );
  }

  if (missing || reels.length === 0) {
    return (
      <View style={styles.screen}>
        <StatusBar barStyle="light-content" backgroundColor={colors.ink} />
        <BackButton top={insets.top} onPress={() => router.back()} />
        <ReelFeedState
          icon={feed.failed ? "refresh" : "eye-off"}
          title={feed.failed ? "You're offline" : "This reel isn't available"}
          body={
            feed.failed
              ? "Reels need a connection. Try again in a moment."
              : copy.missingBody
          }
          primaryLabel={feed.failed ? "Try again" : "Watch Reels instead"}
          onPrimary={
            feed.failed ? feed.refresh : () => openTab("/(tabs)/reels")
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={colors.ink} />

      <ReelPager
        reels={reels}
        height={cellHeight}
        topInset={insets.top}
        bottomInset={insets.bottom + 16}
        sheetOpen={
          actions.infoReel !== null || reportReelTarget !== null || optionsReel !== null
        }
        commentsReelId={comments.reel?.id ?? null}
        commentsProgress={comments.progress}
        commentsSheetHeight={comments.sheetHeight}
        initialIndex={startIndex}
        followedIds={actions.followedIds}
        savedIds={actions.savedIds}
        onEndReached={scoped ? (feed.exhausted ? more.loadMore : feed.loadMore) : () => {}}
        onWatched={(reel) => feedFor(reel.id).markViewed(reel.id)}
        onLike={(reel) => actions.requireAccount(() => void feedFor(reel.id).toggleLike(reel.id))}
        onComments={comments.open}
        onShare={(reel) => void actions.share(reel)}
        onSave={actions.saveFirstProduct}
        onMore={setOptionsReel}
        onOpenAuthor={actions.openAuthor}
        onFollow={actions.toggleFollow}
        onOpenDetails={actions.openInfo}
        onOpenProduct={(reel, product) => {
          feedFor(reel.id).markProductTap(reel.id, product.id);
          actions.openProduct(reel, product);
        }}
        onSeeSimilar={actions.seeSimilar}
      />

      <BackButton top={insets.top} onPress={() => router.back()} />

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

      <AuthPromptModal
        visible={actions.authPromptOpen}
        {...REEL_AUTH_PROMPT}
        returnTo={`/reel/${reelId}`}
        onClose={actions.closeAuthPrompt}
      />
    </View>
  );
}

function BackButton({ top, onPress }: { top: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={[styles.back, { top: top + 8 }]}
      hitSlop={8}
    >
      <View style={styles.backDisc}>
        <LineIcon name="chevron-left" size={17} color={colors.white} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  centre: { flex: 1, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
  back: { position: "absolute", left: 14, zIndex: 10 },
  backDisc: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: alpha(colors.ink, 0.55),
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.22),
    alignItems: "center",
    justifyContent: "center",
  },
});

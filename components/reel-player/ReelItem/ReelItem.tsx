import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from "react-native-reanimated";
import { ReelActionRail } from "../ReelActionRail";
import { ReelMeta } from "../ReelMeta";
import { ReelProductStrip } from "../ReelProductStrip";
import type { ReelItemProps } from "./ReelItem.types";
import { authorNoun } from "@/lib/reel-copy";

/**
 * Sound is a property on the player, and the React Compiler won't allow a
 * hook's value to be assigned to inside the component. Doing it through a
 * module-level function keeps the mutation where expo-video expects it.
 */
function applyMute(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

/**
 * One full-screen reel (Flow 04 V1): muted autoplay, tap for sound, and the
 * overlay that turns it into a shop.
 *
 * `mounted` is the important prop. Only the reel on screen and its two
 * neighbours get a player at all — a player per cell runs Android out of
 * hardware video decoders within a handful of swipes, and the cover image is
 * indistinguishable from a paused video while you're not looking at it.
 */
/** Long enough to catch a second tap, short enough not to feel laggy. */
const DOUBLE_TAP_MS = 260;
/** Breathing room around the video once it has shrunk above the comments. */
const SHRUNK_TOP_GAP = 8;
const SHRUNK_BOTTOM_GAP = 12;
const SHRUNK_RADIUS = 14;

export function ReelItem({
  reel,
  height,
  topInset,
  bottomInset,
  showCommentBar = true,
  mounted,
  playing,
  paused,
  onTogglePause,
  muted,
  following,
  saved,
  commentsProgress,
  commentsSheetHeight = 0,
  onToggleMute,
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
}: ReelItemProps) {
  const [failed, setFailed] = useState(false);
  const [heartFlash, setHeartFlash] = useState(false);
  const lastTap = useRef(0);
  const singleTap = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const player = useVideoPlayer(mounted ? { uri: reel.videoUrl } : null, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });

  // Play only while this is the reel on screen; a paused player still holds a
  // decoder, so the pager unmounts the source when it goes far enough away.
  useEffect(() => {
    if (!mounted) return;
    if (playing && !paused) player.play();
    else player.pause();
  }, [mounted, paused, playing, player]);

  useEffect(() => {
    if (mounted) applyMute(player, muted);
  }, [mounted, muted, player]);

  useEffect(
    () => () => {
      if (singleTap.current) clearTimeout(singleTap.current);
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    []
  );

  // A view counts after two seconds of actual playback, not on arrival.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(onWatched, 2000);
    return () => clearTimeout(timer);
  }, [playing, onWatched]);

  useEffect(() => {
    if (!mounted) return;
    const subscription = player.addListener("statusChange", ({ status, error }) => {
      if (status === "error" || error) setFailed(true);
      if (status === "readyToPlay") setFailed(false);
    });
    return () => subscription.remove();
  }, [mounted, player]);

  // Comments open (Instagram / TikTok): the video keeps playing but shrinks,
  // aspect intact, into whatever the panel leaves free at the top, and the
  // shop overlay steps aside. Scaling happens about the centre, so the lift is
  // what puts the top edge back under the status bar.
  const shrunkTop = topInset + SHRUNK_TOP_GAP;
  const room = height - commentsSheetHeight - shrunkTop - SHRUNK_BOTTOM_GAP;
  const shrunkScale = Math.min(1, Math.max(0.2, room / height));
  const shrunkLift = shrunkTop - (height * (1 - shrunkScale)) / 2;

  const mediaStyle = useAnimatedStyle(() => {
    const open = commentsProgress ? commentsProgress.get() : 0;
    const scale = 1 + (shrunkScale - 1) * open;
    return {
      // Divided by the scale so the corner reads as 14pt at any size.
      borderRadius: (SHRUNK_RADIUS * open) / scale,
      transform: [{ translateY: shrunkLift * open }, { scale }],
    };
  });
  const chromeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(commentsProgress ? commentsProgress.get() : 0, [0, 0.5], [1, 0], Extrapolation.CLAMP),
  }));

  /**
   * One tap pauses, two likes — the convention every video app shares. The
   * first tap waits out the double-tap window before acting, otherwise a
   * double tap would pause and like at the same time.
   */
  const handleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      if (singleTap.current) {
        clearTimeout(singleTap.current);
        singleTap.current = null;
      }
      if (!reel.isLiked) onLike();
      setHeartFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setHeartFlash(false), 650);
      return;
    }
    lastTap.current = now;
    singleTap.current = setTimeout(() => {
      singleTap.current = null;
      onTogglePause();
    }, DOUBLE_TAP_MS);
  };

  return (
    <View style={[styles.item, { height }]}>
      {/* The cover sits under the video: first frame while it buffers, and the
          whole picture when playback fails (V6a — the sale still works). */}
      <Animated.View style={[styles.media, mediaStyle]}>
        <Image source={{ uri: reel.thumbnailUrl }} style={styles.cover} contentFit="cover" />

        {mounted && !failed ? (
          <Pressable
            onPress={handleTap}
            style={styles.videoTap}
            accessibilityRole="button"
            accessibilityLabel="Tap to pause, double tap to like"
          >
            <VideoView
              player={player}
              style={styles.video}
              contentFit="cover"
              nativeControls={false}
              surfaceType="textureView"
            />
          </Pressable>
        ) : null}
      </Animated.View>

      {failed ? (
        <Animated.View style={[styles.failed, chromeStyle]}>
          <View style={styles.failedDisc}>
            <LineIcon name="refresh" size={24} color={colors.white} />
          </View>
          <Typography variation="h3" style={styles.failedTitle}>
            This reel didn&apos;t load
          </Typography>
          <Typography variation="body-xs" style={styles.failedBody}>
            Your connection dropped mid-video. The item below is still for sale.
          </Typography>
          <Pressable
            onPress={() => {
              setFailed(false);
              player.replace({ uri: reel.videoUrl });
              player.play();
            }}
            accessibilityRole="button"
          >
            <View style={styles.retry}>
              <Typography variation="caption" style={styles.retryText}>
                Try again
              </Typography>
            </View>
          </Pressable>
        </Animated.View>
      ) : null}

      {paused && !failed ? (
        <View style={styles.pausedBadge} pointerEvents="none">
          <LineIcon name="play" size={26} color={colors.white} fill={colors.white} />
        </View>
      ) : null}

      {heartFlash ? (
        <View style={styles.heartFlash} pointerEvents="none">
          <LineIcon name="heart" size={96} color={colors.white} fill={colors.white} />
        </View>
      ) : null}

      {/* Gradients, not a flat wash: they darken exactly where the controls
          sit and leave the middle of the video untouched. Without them white
          icons disappear over a pale frame. */}
      <Animated.View style={[StyleSheet.absoluteFill, chromeStyle]} pointerEvents="none">
        <LinearGradient colors={[alpha(colors.ink, 0.55), "transparent"]} style={styles.scrimTop} />
        <LinearGradient colors={["transparent", alpha(colors.ink, 0.9)]} style={styles.scrimBottom} />
      </Animated.View>

      {failed ? null : (
        <Animated.View style={[styles.muteButton, { top: topInset + 8 }, chromeStyle]}>
          <Pressable
            onPress={onToggleMute}
            accessibilityRole="button"
            accessibilityLabel={muted ? "Turn sound on" : "Mute"}
            hitSlop={8}
          >
            <View style={styles.muteDisc}>
              <LineIcon name={muted ? "mute" : "sound"} size={19} color={colors.white} />
            </View>
          </Pressable>
        </Animated.View>
      )}

      <Animated.View style={[styles.overlay, { paddingBottom: bottomInset }, chromeStyle]}>
        <View style={styles.overlayRow}>
          <View style={styles.metaColumn}>
            <ReelMeta
              author={reel.author}
              caption={reel.caption}
              following={following}
              isMine={reel.isMine}
              onOpenAuthor={onOpenAuthor}
              onFollow={onFollow}
              onOpenDetails={onOpenDetails}
            />
          </View>
          <ReelActionRail
            liked={reel.isLiked}
            likeCount={reel.likeCount}
            commentCount={reel.commentCount}
            saved={saved}
            isMine={reel.isMine}
            onLike={onLike}
            onComments={onComments}
            onShare={onShare}
            onSave={onSave}
            onMore={onMore}
          />
        </View>

        <View>
          <ReelProductStrip
            products={reel.products}
            noun={authorNoun(reel.author)}
            onOpen={onOpenProduct}
            onSeeSimilar={onSeeSimilar}
          />
        </View>

        {showCommentBar ? (
          <Pressable
            onPress={onComments}
            accessibilityRole="button"
            accessibilityLabel={
              reel.commentCount > 0
                ? `Read ${reel.commentCount} comments`
                : "Ask about this item"
            }
          >
            {({ pressed }) => (
              <View style={[styles.commentBar, pressed && styles.commentBarPressed]}>
                <LineIcon name="comment" size={17} color={colors.white} />
                <Typography variation="body-xs" style={styles.commentBarText}>
                  {reel.commentCount > 0
                    ? `Read ${reel.commentCount} ${reel.commentCount === 1 ? "question" : "questions"}`
                    : "Ask about the fit, the fabric, the wear"}
                </Typography>
              </View>
            )}
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { width: "100%", backgroundColor: colors.ink, justifyContent: "flex-end" },
  // Cover and video move as one, and the rounded corners need the clip.
  media: { position: "absolute", inset: 0, overflow: "hidden", backgroundColor: colors.ink },
  cover: { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.9 },
  videoTap: { position: "absolute", inset: 0 },
  video: { width: "100%", height: "100%" },
  scrimTop: { position: "absolute", top: 0, left: 0, right: 0, height: 140 },
  scrimBottom: { position: "absolute", bottom: 0, left: 0, right: 0, height: 320 },
  commentBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 14,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.ink, 0.55),
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.18),
  },
  commentBarPressed: { opacity: 0.8 },
  commentBarText: { color: colors.white, fontFamily: fonts.semibold },
  // Same 40pt disc as the rail buttons — one size for every control on the
  // video. `top` comes from the prop: the status bar on a pushed player, the
  // Following/For You row in the tab.
  pausedBadge: {
    position: "absolute",
    top: "46%",
    alignSelf: "center",
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: alpha(colors.ink, 0.45),
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  heartFlash: {
    position: "absolute",
    top: "38%",
    alignSelf: "center",
    opacity: 0.92,
    zIndex: 5,
  },
  muteButton: { position: "absolute", right: 14, zIndex: 6 },
  muteDisc: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: alpha(colors.ink, 0.55),
    borderWidth: 1,
    borderColor: alpha(colors.white, 0.22),
    alignItems: "center",
    justifyContent: "center",
  },
  failed: { position: "absolute", top: "30%", left: 0, right: 0, alignItems: "center", gap: 8, paddingHorizontal: 40 },
  failedDisc: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: alpha(colors.white, 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
  failedTitle: { color: colors.white, fontFamily: fonts.extrabold, marginTop: 6, textAlign: "center" },
  failedBody: { color: alpha(colors.white, 0.72), textAlign: "center", lineHeight: 18 },
  retry: {
    marginTop: 8,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.white, 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
  retryText: { color: colors.white, fontFamily: fonts.bold },
  overlay: { gap: 12, paddingBottom: 2 },
  overlayRow: { flexDirection: "row", alignItems: "flex-end", gap: 12, paddingHorizontal: 14 },
  metaColumn: { flex: 1, minWidth: 0 },
});

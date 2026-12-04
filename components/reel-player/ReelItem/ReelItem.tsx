import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View, type GestureResponderEvent } from "react-native";
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from "react-native-reanimated";
import { ReelActionRail } from "../ReelActionRail";
import { ReelMeta } from "../ReelMeta";
import { ReelProductStrip } from "../ReelProductStrip";
import { LIKE_HEART_MS, LikeHeart, PausedOverlay } from "../ReelTapFeedback";
import type { ReelItemProps } from "./ReelItem.types";
import { Events, track } from "@/lib/analytics/events";
import { authorNoun } from "@/lib/reel-copy";
import { reelVideoFit } from "@/lib/reel-rules";

/**
 * Sound is a property on the player, and the React Compiler won't allow a
 * hook's value to be assigned to inside the component. Doing it through a
 * module-level function keeps the mutation where expo-video expects it.
 */
function applyMute(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

/**
 * One full-screen reel (Flow 04 V1): muted autoplay and the overlay that turns
 * it into a shop. The gestures are TikTok's — tap to pause (sound is switched
 * from the paused state), double tap to like, hold for the options sheet.
 *
 * `mounted` is the important prop. Only the reel on screen and its two
 * neighbours get a player at all — a player per cell runs Android out of
 * hardware video decoders within a handful of swipes, and the cover image is
 * indistinguishable from a paused video while you're not looking at it.
 */
/** Long enough to catch a second tap, short enough not to feel laggy. */
const DOUBLE_TAP_MS = 260;
/** Hold this long for the options sheet. */
const LONG_PRESS_MS = 350;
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
  muted,
  following,
  saved,
  commentsProgress,
  commentsSheetHeight = 0,
  onToggleMute,
  onTogglePause,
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
  // The cover only stands in until the video draws its first frame. Left
  // underneath, a cover of a different shape (a seller's own photo, or any
  // cover behind a wide video) shows around the playing video.
  const [firstFrame, setFirstFrame] = useState(false);
  const [wasMounted, setWasMounted] = useState(mounted);
  if (mounted !== wasMounted) {
    setWasMounted(mounted);
    // Swiped far enough away to lose its player: the next one starts blank.
    if (!mounted) setFirstFrame(false);
  }
  const showCover = !mounted || failed || !firstFrame;
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number; tilt: number }[]>([]);
  const lastTap = useRef(0);
  const singleTap = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Tall videos fill the screen; wider ones show whole between dark bars
  // (TikTok), so nothing in the shot gets cropped away.
  const fit = reelVideoFit(reel.width, reel.height);

  const player = useVideoPlayer(mounted ? { uri: reel.videoUrl } : null, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });

  // Play only while this is the reel on screen; a paused player still holds a
  // decoder, so the pager unmounts the source when it goes far enough away.
  useEffect(() => {
    if (!mounted) return;
    if (playing) player.play();
    else player.pause();
  }, [mounted, playing, player]);

  useEffect(() => {
    if (mounted) applyMute(player, muted);
  }, [mounted, muted, player]);

  useEffect(
    () => () => {
      if (singleTap.current) clearTimeout(singleTap.current);
      heartTimers.current.forEach(clearTimeout);
    },
    []
  );

  // A view counts after two seconds of actual playback, not on arrival.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(onWatched, 2000);
    return () => clearTimeout(timer);
  }, [playing, onWatched]);

  // Reels loop, so playToEnd fires on every lap (iOS and Android); only the
  // first one counts as watched in full.
  const watchedFull = useRef(false);
  useEffect(() => {
    if (!mounted) return;
    const subscription = player.addListener("playToEnd", () => {
      if (watchedFull.current) return;
      watchedFull.current = true;
      track(Events.REEL_WATCHED_FULL);
    });
    return () => subscription.remove();
  }, [mounted, player]);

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

  const cancelSingleTap = () => {
    if (singleTap.current) {
      clearTimeout(singleTap.current);
      singleTap.current = null;
    }
  };

  /** A heart where the finger landed; it removes itself once it has floated off. */
  const spawnHeart = (x: number, y: number) => {
    const id = Date.now() + Math.random();
    setHearts((current) => [...current, { id, x, y, tilt: Math.random() * 40 - 20 }]);
    heartTimers.current.push(
      setTimeout(() => setHearts((current) => current.filter((heart) => heart.id !== id)), LIKE_HEART_MS)
    );
  };

  /**
   * One tap pauses or resumes, two like (TikTok). The first tap waits out the
   * double-tap window before acting, otherwise a double tap would pause and
   * like at the same time. A double tap never unlikes — it only ever adds a
   * heart.
   */
  const handleTap = (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent;
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      cancelSingleTap();
      if (!reel.isLiked) onLike();
      spawnHeart(locationX, locationY);
      return;
    }
    lastTap.current = now;
    singleTap.current = setTimeout(() => {
      singleTap.current = null;
      onTogglePause();
    }, DOUBLE_TAP_MS);
  };

  /** Hold for the options sheet (TikTok), with a tick so it feels deliberate. */
  const handleLongPress = () => {
    cancelSingleTap();
    lastTap.current = 0;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onMore();
  };

  return (
    <View style={[styles.item, { height }]}>
      {/* The cover sits under the video: first frame while it buffers, and the
          whole picture when playback fails (V6a — the sale still works). */}
      <Animated.View style={[styles.media, mediaStyle]}>
        {showCover ? (
          <Image
            source={{ uri: reel.thumbnailUrl }}
            style={fit === "contain" ? styles.fittedCover : styles.cover}
            contentFit={fit}
          />
        ) : null}

        {mounted && !failed ? (
          <Pressable
            onPress={handleTap}
            onLongPress={handleLongPress}
            delayLongPress={LONG_PRESS_MS}
            style={styles.videoTap}
            accessibilityRole="button"
            accessibilityLabel={paused ? "Play" : "Pause"}
            accessibilityHint="Double tap quickly to like, hold for more options"
          >
            <VideoView
              player={player}
              style={styles.video}
              contentFit={fit}
              onFirstFrameRender={() => setFirstFrame(true)}
              nativeControls={false}
              surfaceType="textureView"
            />
          </Pressable>
        ) : null}

        {/* Inside the media view, so it shrinks with the video when the
            comments open. */}
        {paused && mounted && !failed ? <PausedOverlay muted={muted} onToggleMute={onToggleMute} /> : null}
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
              setFirstFrame(false);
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

      {hearts.map((heart) => (
        <LikeHeart key={heart.id} x={heart.x} y={heart.y} tilt={heart.tilt} />
      ))}

      {/* Only the bottom is darkened, where the caption and product card sit.
          The top stays clean like TikTok's; the tab row carries its own text
          shadow instead. */}
      <Animated.View style={[StyleSheet.absoluteFill, chromeStyle]} pointerEvents="none">
        <LinearGradient colors={["transparent", alpha(colors.ink, 0.9)]} style={styles.scrimBottom} />
      </Animated.View>

      {/* box-none all the way down: the row is as tall as the rail and as wide
          as the screen, and without it the empty space beside the caption and
          under the card swallows taps meant for the video. */}
      <Animated.View
        style={[styles.overlay, { paddingBottom: bottomInset }, chromeStyle]}
        pointerEvents="box-none"
      >
        <View style={styles.overlayRow} pointerEvents="box-none">
          <View style={styles.metaColumn} pointerEvents="box-none">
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

        <View pointerEvents="box-none">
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
  fittedCover: { position: "absolute", inset: 0, width: "100%", height: "100%" },
  videoTap: { position: "absolute", inset: 0 },
  video: { width: "100%", height: "100%" },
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

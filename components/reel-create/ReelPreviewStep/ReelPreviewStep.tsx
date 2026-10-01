import { LineIcon } from "@/components/_atomic/atoms";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius, spacing } from "@/constants/tokens";
import { formatDuration } from "@/lib/reel-rules";
import { pickCoverImage } from "@/lib/pick-reel-video";
import { useEvent } from "expo";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import type { ReelPreviewStepProps } from "./ReelPreviewStep.types";

/** The React Compiler won't allow a hook's value to be assigned to in place. */
function applyMute(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

function togglePlayback(player: VideoPlayer, playing: boolean) {
  if (playing) player.pause();
  else player.play();
}

/**
 * Step 1 of posting (Flow 04 R5): the video playing in a stage that fills the
 * screen, and the six frames the seller picks a cover from.
 *
 * The cover is the only real decision here — it becomes the thumbnail in every
 * feed — so the label says "the frame buyers see first" rather than "cover
 * image", and nothing else competes for the screen.
 */
export function ReelPreviewStep({
  video,
  coverIndex,
  onPickCover,
  customCover,
  onPickCustomCover,
  onNext,
}: ReelPreviewStepProps) {
  const [muted, setMuted] = useState(false);
  const [coverNotice, setCoverNotice] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  // Five and a half frames across, whatever the phone: big enough to tell one
  // frame from another, which a 44pt thumbnail was not.
  const frameWidth = Math.round((width - spacing.gutter * 2 - FRAME_GAP * 5) / 5.5);
  const frameHeight = Math.round(frameWidth * (16 / 9));
  const noFrames = video.coverFrames.length === 0;

  const chooseCoverPhoto = async () => {
    setCoverNotice(null);
    const result = await pickCoverImage();
    if (result.status === "picked") onPickCustomCover(result.uri);
    else if (result.status === "denied") {
      setCoverNotice("Photo access is off — turn it on in Settings to use a photo.");
    }
  };

  const player = useVideoPlayer({ uri: video.uri }, (instance) => {
    instance.loop = true;
    instance.muted = false;
    // Drives the scrubber; without it the player emits no progress at all.
    instance.timeUpdateEventInterval = 0.25;
    instance.play();
  });

  // The initial value has to be the whole payload, so the live fields are
  // spelled out as null — this is a local file, never a stream.
  const { currentTime } = useEvent(player, "timeUpdate", {
    currentTime: 0,
    currentLiveTimestamp: null,
    currentOffsetFromLive: null,
    bufferedPosition: 0,
  });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: true });

  const durationMs = video.durationMs || 1;
  const progress = Math.min(1, Math.max(0, (currentTime * 1000) / durationMs));

  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        <VideoView
          player={player}
          style={styles.video}
          contentFit="contain"
          nativeControls={false}
          // Android: a TextureView survives being recycled in a list.
          surfaceType="textureView"
        />

        <Pressable
          onPress={() => {
            const next = !muted;
            setMuted(next);
            applyMute(player, next);
          }}
          style={styles.soundChip}
          accessibilityRole="button"
          accessibilityLabel={muted ? "Turn sound on" : "Mute"}
          hitSlop={6}
        >
          <LineIcon name={muted ? "mute" : "sound"} size={14} color={colors.white} />
          <Typography variation="caption" style={styles.soundText}>
            {muted ? "Muted" : "Sound on"}
          </Typography>
        </Pressable>

        <View style={styles.scrubber}>
          <Pressable
            onPress={() => togglePlayback(player, isPlaying)}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? "Pause" : "Play"}
            hitSlop={8}
          >
            <LineIcon name={isPlaying ? "pause" : "play"} size={14} color={colors.white} strokeWidth={2.4} />
          </Pressable>
          <Typography variation="caption" style={styles.time}>
            {formatDuration(currentTime * 1000)}
          </Typography>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress * 100}%` }]}>
              <View style={styles.knob} />
            </View>
          </View>
          <Typography variation="caption" style={styles.time}>
            {formatDuration(durationMs)}
          </Typography>
        </View>
      </View>

      <View style={styles.labelRow}>
        <Typography variation="overline" style={styles.label}>
          Cover
        </Typography>
        <Typography variation="caption" style={styles.labelHint}>
          {noFrames ? "Choose a photo for the cover" : "Pick the frame buyers see first"}
        </Typography>
      </View>

      {/* flexGrow: 0 — a horizontal ScrollView in a column otherwise swallows
          the remaining height and pushes the button off the screen. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.framesRow, { height: frameHeight }]}
        contentContainerStyle={styles.frames}
      >
        {/* Your own photo, first: a clean flat-lay usually beats any frame. */}
        <Pressable
          onPress={chooseCoverPhoto}
          accessibilityRole="button"
          accessibilityLabel="Choose a cover photo from your gallery"
        >
          <View
            style={[
              styles.photoTile,
              { width: frameWidth, height: frameHeight },
              noFrames && styles.photoTileLead,
            ]}
          >
            <LineIcon name="plus" size={16} color={colors.white} strokeWidth={2.4} />
            <Typography variation="caption" style={styles.photoTileText}>
              Photo
            </Typography>
          </View>
        </Pressable>

        {customCover ? (
          <Image
            source={{ uri: customCover }}
            style={[styles.frame, styles.frameOn, { width: frameWidth, height: frameHeight }]}
            contentFit="cover"
          />
        ) : null}

        {video.coverFrames.map((frame, index) => (
          <Pressable
            key={frame}
            onPress={() => onPickCover(index)}
            accessibilityRole="button"
            accessibilityState={{ selected: !customCover && index === coverIndex }}
            accessibilityLabel={`Cover frame ${index + 1} of ${video.coverFrames.length}`}
          >
            <Image
              source={{ uri: frame }}
              style={[
                styles.frame,
                { width: frameWidth, height: frameHeight },
                !customCover && index === coverIndex && styles.frameOn,
              ]}
              contentFit="cover"
            />
          </Pressable>
        ))}
      </ScrollView>

      {noFrames && !customCover ? (
        <Typography variation="caption" style={styles.notice}>
          We couldn&apos;t read still frames from this video, so pick a photo for the cover.
        </Typography>
      ) : null}
      {coverNotice ? (
        <Typography variation="caption" style={styles.notice}>
          {coverNotice}
        </Typography>
      ) : null}

      <View style={styles.footer}>
        {/* tertiary = canvas fill, ink label: the only variant that reads on
            the dark stage. "secondary" is an ink outline with ink text, which
            on this ground is invisible (but still tappable). */}
        <Button
          label="Next · add details"
          variant="tertiary"
          disabled={noFrames && !customCover}
          onPress={onNext}
        />
      </View>
    </View>
  );
}

const FRAME_GAP = 6;

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  stage: {
    flex: 1,
    margin: spacing.gutter,
    marginBottom: spacing.md,
    borderRadius: radius.gallery,
    overflow: "hidden",
    backgroundColor: colors.inkDeep,
  },
  video: { width: "100%", height: "100%" },
  soundChip: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.ink, 0.5),
  },
  soundText: { color: colors.white, fontFamily: fonts.bold },
  scrubber: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  time: {
    color: colors.white,
    fontFamily: fonts.semibold,
    fontVariant: ["tabular-nums"],
  },
  track: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: alpha(colors.white, 0.3),
  },
  fill: { height: 3, borderRadius: 2, backgroundColor: colors.white },
  knob: {
    position: "absolute",
    right: -5,
    top: -4,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.white,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter + 4,
    paddingBottom: 7,
  },
  label: { color: alpha(colors.white, 0.5) },
  labelHint: { color: alpha(colors.white, 0.5) },
  // flexGrow: 0 — a horizontal ScrollView in a column otherwise swallows the
  // remaining height and pushes the button off the screen.
  framesRow: { flexGrow: 0 },
  frames: { gap: FRAME_GAP, paddingHorizontal: spacing.gutter },
  frame: {
    borderRadius: 10,
    opacity: 0.55,
    backgroundColor: colors.inkDeep,
  },
  frameOn: {
    opacity: 1,
    borderWidth: 2.5,
    borderColor: colors.amber,
  },
  photoTile: {
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: alpha(colors.white, 0.4),
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  photoTileLead: { borderColor: colors.amber, borderStyle: "solid" },
  photoTileText: { color: colors.white, fontFamily: fonts.bold },
  notice: {
    color: alpha(colors.white, 0.72),
    paddingHorizontal: spacing.gutter + 4,
    paddingTop: 8,
    lineHeight: 16,
  },
  footer: { padding: spacing.gutter },
});

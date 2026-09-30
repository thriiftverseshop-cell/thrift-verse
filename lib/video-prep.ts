import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { createVideoPlayer, type VideoPlayer } from "expo-video";
import { NativeModules, TurboModuleRegistry } from "react-native";

import { validatePickedVideo, type PickedVideo } from "@/lib/reel-rules";
import { REEL_LIMITS } from "@/lib/types/reels";
import type { PreparedVideo, VideoRejection } from "@/lib/types/reels";

export { formatDuration, formatMb, validatePickedVideo } from "@/lib/reel-rules";
export type { PickedVideo } from "@/lib/reel-rules";

/**
 * Turning a video from the gallery into something postable: check it, transcode
 * it, and pull the frames the seller picks a cover from. No React here.
 *
 * Two things make this less trivial than it looks:
 *   * iPhones record HEVC .mov, which a lot of the Android phones our buyers
 *     use can't play at all. Everything is transcoded to H.264 MP4.
 *   * The picker's own numbers can't be trusted — `duration` may be null and
 *     Android often reports pre-rotation width/height. Dimensions come from a
 *     decoded frame instead, which is rotation-correct by definition.
 */

/** Bytes on disk, or 0 when the file can't be read. */
export async function fileSizeOf(uri: string): Promise<number> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists && typeof info.size === "number" ? info.size : 0;
  } catch {
    return 0;
  }
}

let compressorChecked = false;
let compressorPresent = false;

/**
 * Is the compressor actually in this binary?
 *
 * Asked through the module registry rather than by importing the package:
 * react-native-compressor answers every property access with a thrown linking
 * error when its native side is missing, which turns a known, handled
 * condition into a red box. Checked once — the answer can't change without a
 * new build. Both registries are consulted because the module is a TurboModule
 * on the new architecture and a legacy NativeModule on the old one.
 */
function compressorAvailable(): boolean {
  if (compressorChecked) return compressorPresent;
  compressorChecked = true;
  try {
    compressorPresent = Boolean(
      TurboModuleRegistry.get("Compressor") ?? NativeModules.Compressor
    );
  } catch {
    compressorPresent = false;
  }
  if (!compressorPresent) {
    console.log(
      "[reels] Compression is off: react-native-compressor isn't in this build. " +
        "Videos upload as picked — rebuild the dev client to enable it."
    );
  }
  return compressorPresent;
}

/**
 * Transcodes to H.264 MP4 and shrinks to a sane size for mobile data.
 *
 * react-native-compressor is a native module, so a dev client built before it
 * was added won't have it. That's a missing optimisation, not a crash: we fall
 * back to the original file, which still plays — just larger, and on iOS still
 * HEVC. `minimumFileSizeForCompress: 0` forces the transcode even for small
 * files, because the point is the codec as much as the size.
 */
export async function compressVideo(
  uri: string,
  onProgress?: (fraction: number) => void
): Promise<string> {
  if (!compressorAvailable()) return uri;

  try {
    // Required lazily, not imported: the package's top level reaches for its
    // native module, so a static import would throw at load in a build
    // without it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Video } = require("react-native-compressor");
    const output = await Video.compress(
      uri,
      {
        compressionMethod: "manual",
        maxSize: 1280,
        minimumFileSizeForCompress: 0,
        progressDivider: 5,
      },
      (progress: number) => onProgress?.(Math.min(1, Math.max(0, progress)))
    );
    return output || uri;
  } catch (error) {
    console.warn("Video compression unavailable, uploading the original:", error);
    return uri;
  }
}

/**
 * Waits for the player to actually have the asset open.
 *
 * `createVideoPlayer` returns immediately and loads in the background, so
 * asking for thumbnails straight away gets nothing back — which is what used
 * to surface as "we couldn't read that video". An iCloud video that is still
 * downloading sits in `loading` for a while, hence the generous timeout.
 */
function waitUntilReady(player: VideoPlayer, timeoutMs = 15_000): Promise<boolean> {
  if (player.status === "readyToPlay") return Promise.resolve(true);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      subscription.remove();
      resolve(ready);
    };

    const timer = setTimeout(() => finish(false), timeoutMs);
    const subscription = player.addListener("statusChange", ({ status }) => {
      if (status === "readyToPlay") finish(true);
      if (status === "error") finish(false);
    });
  });
}

export interface VideoFacts {
  frames: string[];
  width: number | null;
  height: number | null;
  /** The player's own duration in ms — the picker's can be missing or wrong. */
  durationMs: number;
}

/**
 * Opens the video, reads how long it really is, and pulls evenly spaced frames
 * as local JPEGs for the cover strip.
 *
 * Frames are best-effort: some files play but refuse to hand over a still, and
 * that shouldn't cost the seller their video — they can choose a cover photo
 * instead. An empty `frames` array is a normal outcome here, not a failure.
 */
export async function readVideoFacts(
  uri: string,
  fallbackDurationMs: number,
  count: number = REEL_LIMITS.coverFrameCount
): Promise<VideoFacts> {
  const player = createVideoPlayer({ uri });
  try {
    const ready = await waitUntilReady(player);
    const playerDurationMs = Math.round((player.duration ?? 0) * 1000);
    const durationMs = playerDurationMs > 0 ? playerDurationMs : fallbackDurationMs;

    if (!ready) {
      console.warn("[reels] The player never became ready for", uri);
      return { frames: [], width: null, height: null, durationMs };
    }

    const durationSec = Math.max(durationMs, 1000) / 1000;
    // Skip the very start and end — both are usually a blur of hands.
    const times = Array.from({ length: count }, (_, index) =>
      Number(((durationSec * (index + 0.5)) / count).toFixed(2))
    );

    try {
      const thumbnails = await player.generateThumbnailsAsync(times);
      const frames: string[] = [];
      for (const thumbnail of thumbnails) {
        const rendered = await ImageManipulator.ImageManipulator.manipulate(thumbnail).renderAsync();
        const saved = await rendered.saveAsync({
          format: ImageManipulator.SaveFormat.JPEG,
          compress: 0.85,
        });
        frames.push(saved.uri);
      }
      const first = thumbnails[0];
      return { frames, width: first?.width ?? null, height: first?.height ?? null, durationMs };
    } catch (thumbnailError) {
      console.warn("[reels] Couldn't read frames from the video:", thumbnailError);
      return { frames: [], width: null, height: null, durationMs };
    }
  } finally {
    player.release();
  }
}

export interface PrepareResult {
  video?: PreparedVideo;
  rejection?: VideoRejection;
}

/**
 * The whole preparation step behind screen R5b: transcode, then read the
 * video's real length and its cover frames. `onProgress` drives the
 * "Getting your video ready · 64%" line.
 *
 * The length is checked again here because this is the first point at which it
 * is known for certain: expo-image-picker reports `duration` as null on plenty
 * of Android devices, and the picker's own limit doesn't apply to gallery picks
 * there at all.
 */
export async function prepareVideo(
  asset: PickedVideo,
  onProgress?: (fraction: number) => void
): Promise<PrepareResult> {
  if (!asset.uri) return { rejection: "unreadable" };

  const pickedSize = asset.fileSize ?? (await fileSizeOf(asset.uri));
  const earlyRejection = validatePickedVideo(asset, pickedSize);
  if (earlyRejection) return { rejection: earlyRejection };

  const compressedUri = await compressVideo(asset.uri, onProgress);
  const facts = await readVideoFacts(compressedUri, asset.duration ?? 0);

  // Now the real length is known, so the rule can be applied properly.
  if (facts.durationMs <= 0) return { rejection: "unreadable" };
  if (facts.durationMs < REEL_LIMITS.minDurationMs) return { rejection: "too-short" };
  if (facts.durationMs > REEL_LIMITS.maxDurationMs) return { rejection: "too-long" };

  const sizeBytes = await fileSizeOf(compressedUri);
  if (sizeBytes > REEL_LIMITS.maxBytes) return { rejection: "too-large" };

  return {
    video: {
      uri: compressedUri,
      durationMs: facts.durationMs,
      width: facts.width,
      height: facts.height,
      sizeBytes,
      coverFrames: facts.frames,
    },
  };
}


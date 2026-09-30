import { REEL_LIMITS } from "@/lib/types/reels";
import type { VideoRejection } from "@/lib/types/reels";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { validatePickedVideo, type PickedVideo } from "@/lib/reel-rules";
import { compressImage } from "@/lib/upload-helpers";

/**
 * Opening the phone's gallery and checking what comes back. No React here.
 *
 * This runs from wherever the seller tapped "New reel" — the profile, the empty
 * tab — and only a video that passes gets to open the posting screen. Stacking
 * the system picker on top of a freshly pushed modal made the gallery crawl
 * open, and left the seller looking at an empty screen while it did.
 */
export type PickReelVideoResult =
  | { status: "picked"; video: PickedVideo }
  | { status: "cancelled" }
  | { status: "denied" }
  | { status: "rejected"; rejection: VideoRejection; durationMs: number };

export async function pickReelVideo(): Promise<PickReelVideoResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { status: "denied" };

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["videos"],
    // iOS trims in the system UI; Android ignores this, so we check after.
    allowsEditing: true,
    videoMaxDuration: REEL_LIMITS.maxDurationMs / 1000,
    // iCloud-only videos need downloading before they can be read.
    shouldDownloadFromNetwork: true,
    // Ask iOS for H.264 rather than HEVC where it can oblige.
    preferredAssetRepresentationMode:
      ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });

  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return { status: "cancelled" };

  const video: PickedVideo = {
    uri: asset.uri,
    duration: asset.duration,
    fileSize: asset.fileSize,
  };

  // Cheap checks only — length and size. Compression and frame-reading are
  // the posting screen's job, behind its own progress.
  const sizeBytes = asset.fileSize ?? (await fileSizeOf(asset.uri));
  const rejection = validatePickedVideo(video, sizeBytes);
  if (rejection) {
    return { status: "rejected", rejection, durationMs: asset.duration ?? 0 };
  }

  return { status: "picked", video: { ...video, fileSize: sizeBytes } };
}

async function fileSizeOf(uri: string): Promise<number> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists && typeof info.size === "number" ? info.size : 0;
  } catch {
    return 0;
  }
}

/**
 * Pick a photo to use as the reel's cover instead of a frame from the video
 * (Flow 04 R5). A seller who shot a clean flat-lay of the item usually has a
 * better first frame in their camera roll than anything the clip contains.
 *
 * It comes back as a JPEG at the same size the auto frames are, so the upload
 * path doesn't care which of the two it was handed.
 */
export async function pickCoverImage(): Promise<
  { status: "picked"; uri: string } | { status: "cancelled" } | { status: "denied" }
> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { status: "denied" };

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    // Crop to the shape the cover is actually shown in — 9:16 in the feeds,
    // 9:13 in the grids — so nothing important is trimmed off later.
    allowsEditing: true,
    aspect: [9, 16],
    quality: 0.9,
  });

  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return { status: "cancelled" };

  // HEIC and PNG both land here; compressImage renders JPEG either way.
  const uri = await compressImage(asset.uri, { maxDimension: 1280, quality: 0.85 });
  return { status: "picked", uri };
}

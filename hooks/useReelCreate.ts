import { useAuth } from "@/contexts/AuthContext";
import { getProductsByStoreId } from "@/lib/database-helpers";
import { isTaggable } from "@/lib/listing-status";
import { createReel } from "@/lib/reels";
import { uploadToS3 } from "@/lib/s3-upload";
import type { Product } from "@/lib/types/database";
import { REEL_LIMITS } from "@/lib/types/reels";
import type { PreparedVideo, VideoRejection } from "@/lib/types/reels";
import type { PickedVideo } from "@/lib/reel-rules";
import { prepareVideo } from "@/lib/video-prep";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The posting flow behind screens R5–R7c.
 *
 *   preparing → edit → uploading → done | failed
 *
 * The video arrives already picked and length-checked (useReelPicker, from
 * wherever "New reel" was tapped), so this screen opens straight into the work
 * it has to show: compressing, then the cover and caption.
 *
 * A failed upload keeps everything (the compressed file, the chosen cover, the
 * caption, the tags) so "Try again" is one tap and nothing is re-picked or
 * re-compressed. The only thing it doesn't survive is the app being killed.
 */
export type ReelCreateStage = "preparing" | "edit" | "uploading" | "done" | "failed";

/** Which half of the upload is running, for the step list on R7. */
export type UploadStep = "cover" | "video" | "publishing";

export function useReelCreate(picked: PickedVideo | null) {
  const { user } = useAuth();
  const userId = user?.id;

  const [stage, setStage] = useState<ReelCreateStage>("preparing");
  const [rejection, setRejection] = useState<VideoRejection | null>(null);
  /** The video's length, so a late rejection can name it. */
  const [rejectedDurationMs, setRejectedDurationMs] = useState(0);
  const [video, setVideo] = useState<PreparedVideo | null>(null);
  const [coverIndex, setCoverIndex] = useState(0);
  /** A photo from the camera roll, chosen instead of a frame from the video. */
  const [customCover, setCustomCover] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [listings, setListings] = useState<Product[]>([]);
  const [prepareProgress, setPrepareProgress] = useState(0);
  const [uploadStep, setUploadStep] = useState<UploadStep>("cover");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [newReelId, setNewReelId] = useState<string | null>(null);

  // The taggable listings, loaded once — the sheet needs them before the
  // seller reaches it, and a closet has tens of items, not thousands.
  useEffect(() => {
    if (!userId) return;
    let active = true;
    (async () => {
      try {
        const result = await getProductsByStoreId({ storeId: userId, limit: 200 });
        if (active) setListings((result.data ?? []).filter(isTaggable));
      } catch (loadError) {
        console.error("Couldn't load listings to tag:", loadError);
      }
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  // Prepare the handed-over video once: compress it and read the cover frames.
  // Set only from the callback, never synchronously in the effect body.
  const prepared = useRef(false);
  useEffect(() => {
    if (!picked || prepared.current) return;
    prepared.current = true;
    prepareVideo(picked, setPrepareProgress)
      .then((result) => {
        if (result.rejection || !result.video) {
          // A late rejection: the file read fine for the picker but not for us.
          setRejectedDurationMs(picked.duration ?? 0);
          setRejection(result.rejection ?? "unreadable");
          return;
        }
        setVideo(result.video);
        setCoverIndex(0);
        setStage("edit");
      })
      .catch((prepareError) => {
        // Nothing here should throw, but an unhandled rejection would be a red
        // box over a half-drawn screen; the sheet says what happened instead.
        console.error("Couldn't prepare the video:", prepareError);
        setRejectedDurationMs(picked.duration ?? 0);
        setRejection("unreadable");
      });
  }, [picked]);

  const toggleItem = useCallback((productId: string) => {
    setSelectedIds((current) => {
      if (current.includes(productId)) return current.filter((id) => id !== productId);
      if (current.length >= REEL_LIMITS.maxItems) return current;
      return [...current, productId];
    });
  }, []);

  /** Uploads the cover and the video, then writes the reel. */
  const post = useCallback(async () => {
    if (!video || selectedIds.length === 0) return;

    setStage("uploading");
    setError(null);
    setUploadStep("cover");
    setUploadProgress(0);

    try {
      const chosenCover =
        customCover ?? video.coverFrames[coverIndex] ?? video.coverFrames[0];
      const cover = await uploadToS3(chosenCover, "reels", {
        ext: "jpg",
        contentType: "image/jpeg",
      });

      setUploadStep("video");
      const uploaded = await uploadToS3(video.uri, "reels", {
        ext: "mp4",
        contentType: "video/mp4",
        onProgress: setUploadProgress,
      });

      setUploadStep("publishing");
      const reelId = await createReel({
        videoUrl: uploaded.url,
        videoKey: uploaded.key,
        thumbnailUrl: cover.url,
        thumbnailKey: cover.key,
        durationMs: video.durationMs,
        productIds: selectedIds,
        caption: caption.trim(),
        width: video.width,
        height: video.height,
      });

      setNewReelId(reelId);
      setStage("done");
    } catch (postError) {
      setError(postError instanceof Error ? postError.message : "Couldn't post your reel");
      setStage("failed");
    }
  }, [caption, coverIndex, customCover, selectedIds, video]);

  /** From R7b: same file, same details, new presigned URLs. */
  const retry = useCallback(() => {
    void post();
  }, [post]);

  const coverUri =
    customCover ?? video?.coverFrames[coverIndex] ?? video?.coverFrames[0] ?? null;

  const selectedListings = listings.filter((product) => selectedIds.includes(product.id));

  return {
    stage,
    // Preparing
    prepareProgress,
    /** Set when the handed-over file turned out to be unusable after all. */
    rejection,
    rejectedDurationMs,
    dismissRejection: () => setRejection(null),
    // Edit
    video,
    coverIndex,
    /** Picking an auto frame drops a custom photo, and the other way round. */
    setCoverIndex: (index: number) => {
      setCustomCover(null);
      setCoverIndex(index);
    },
    customCover,
    setCustomCover,
    /** What will actually be uploaded as the cover. */
    coverUri,
    caption,
    setCaption,
    listings,
    selectedIds,
    selectedListings,
    toggleItem,
    canPost:
      Boolean(video) &&
      selectedIds.length >= REEL_LIMITS.minItems &&
      caption.length <= REEL_LIMITS.maxCaption,
    // Upload
    post,
    retry,
    uploadStep,
    uploadProgress,
    error,
    newReelId,
  };
}

import { pickReelVideo } from "@/lib/pick-reel-video";
import type { VideoRejection } from "@/lib/types/reels";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";

/**
 * "New reel" from anywhere: open the gallery, and only push the posting screen
 * once a video has passed (Flow 04 R3b/R4).
 *
 * The screen that calls this renders <ReelPickerSheets {...picker} /> so the
 * "photo access is off" and "that video is too long" answers appear where the
 * seller tapped, instead of on a screen that had to be pushed first.
 */
export function useReelPicker() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [rejection, setRejection] = useState<VideoRejection | null>(null);
  const [rejectedDurationMs, setRejectedDurationMs] = useState(0);

  const pick = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setRejection(null);
    try {
      const result = await pickReelVideo();

      if (result.status === "denied") {
        setPermissionDenied(true);
        return;
      }
      if (result.status === "rejected") {
        setRejectedDurationMs(result.durationMs);
        setRejection(result.rejection);
        return;
      }
      if (result.status === "cancelled") return;

      // The posting screen picks it up from here: compress, cover, caption.
      router.push({
        pathname: "/reel/new",
        params: {
          uri: result.video.uri,
          duration: String(result.video.duration ?? 0),
          fileSize: String(result.video.fileSize ?? 0),
        },
      } as never);
    } finally {
      setBusy(false);
    }
  }, [busy, router]);

  return {
    pick,
    /** True while the gallery is opening, so the entry can't be double-tapped. */
    busy,
    permissionDenied,
    dismissPermission: () => setPermissionDenied(false),
    rejection,
    rejectedDurationMs,
    dismissRejection: () => setRejection(null),
  };
}

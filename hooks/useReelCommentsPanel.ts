import type { Reel } from "@/lib/types/reels";
import { useState } from "react";
import { useWindowDimensions } from "react-native";
import { useSharedValue } from "react-native-reanimated";

/** How much of the screen the comments take at rest; the reel keeps the remainder. */
const SHEET_RATIO = 0.62;

/**
 * State shared by the comments panel and the reel it opens over.
 *
 * `progress` runs 0 → 1 as the panel comes up. The panel drives it (open,
 * close, drag) and the reel reads it to shrink itself into the space above —
 * one value, so the video and the panel can never drift apart mid-gesture.
 */
export function useReelCommentsPanel() {
  const { height } = useWindowDimensions();
  const [reel, setReel] = useState<Reel | null>(null);
  const progress = useSharedValue(0);

  return {
    reel,
    open: setReel,
    /** Call once the panel has finished animating out — it unmounts the modal. */
    close: () => setReel(null),
    progress,
    sheetHeight: Math.round(height * SHEET_RATIO),
  };
}

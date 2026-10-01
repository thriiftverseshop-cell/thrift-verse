import type { PickedVideo } from "@/lib/reel-rules";

export interface ReelCreateScreenProps {
  /** The video the seller already chose, handed over by useReelPicker. */
  video: PickedVideo | null;
}

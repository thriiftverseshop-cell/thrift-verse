import type { PreparedVideo } from "@/lib/types/reels";

export interface ReelPreviewStepProps {
  video: PreparedVideo;
  /** Index into video.coverFrames. Ignored while a custom cover is set. */
  coverIndex: number;
  onPickCover: (index: number) => void;
  /** A photo from the camera roll, used instead of a frame. */
  customCover: string | null;
  onPickCustomCover: (uri: string) => void;
  onNext: () => void;
}

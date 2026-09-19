import type { UploadStep } from "@/hooks/useReelCreate";

export interface ReelUploadViewProps {
  coverUri: string;
  /** Video size, for the "18.4 of 31.2 MB" line. */
  sizeBytes: number;
  step: UploadStep;
  /** 0–1 for the current step. */
  progress: number;
  failed?: boolean;
  error?: string | null;
  onRetry: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

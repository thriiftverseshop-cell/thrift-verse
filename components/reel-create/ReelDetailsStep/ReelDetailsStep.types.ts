import type { Product } from "@/lib/types/database";

export interface ReelDetailsStepProps {
  /** Local frame while posting, remote thumbnail while editing. */
  coverUri: string;
  durationMs: number;
  caption: string;
  onCaption: (value: string) => void;
  selected: Product[];
  onOpenTagSheet: () => void;
  onUntag: (productId: string) => void;
  onSubmit: () => void;
  submitLabel: string;
  canSubmit: boolean;
  /** Edit mode (O3): explains the video is fixed, drops the "where it shows" row. */
  editing?: boolean;
}

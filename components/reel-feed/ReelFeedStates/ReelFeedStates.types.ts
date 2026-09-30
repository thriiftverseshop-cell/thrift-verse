import type { LineIconName } from "@/components/_atomic/atoms";

export interface ReelFeedStateProps {
  icon: LineIconName;
  title: string;
  body: string;
  primaryLabel?: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Amber disc — for the finish line at the end of the feed, not for errors. */
  accent?: boolean;
}

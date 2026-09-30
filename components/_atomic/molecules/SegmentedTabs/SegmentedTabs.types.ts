import type { LineIconName } from "@/components/_atomic/atoms";

export interface SegmentedTab<T extends string> {
  value: T;
  label: string;
  /** Shown beside the label, quieter — "Products 24". Omit for no count. */
  count?: number;
  icon?: LineIconName;
}

export interface SegmentedTabsProps<T extends string> {
  tabs: SegmentedTab<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the group for screen readers — "Products or reels". */
  accessibilityLabel?: string;
}

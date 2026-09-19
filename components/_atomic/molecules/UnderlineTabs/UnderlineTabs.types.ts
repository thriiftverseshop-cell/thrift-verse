import type { LineIconName } from "@/components/_atomic/atoms";

export interface UnderlineTab<T extends string> {
  value: T;
  label: string;
  /** Glyph before the label — the profile's Listings / Reels tabs. */
  icon?: LineIconName;
}

export interface UnderlineTabsProps<T extends string> {
  tabs: UnderlineTab<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Tabs share the full width equally, edge to edge — the profile tab rows. */
  fill?: boolean;
}

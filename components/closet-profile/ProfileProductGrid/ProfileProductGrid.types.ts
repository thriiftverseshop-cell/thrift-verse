import type { LineIconName } from "@/components/_atomic/atoms";
import type { ReactNode } from "react";

export interface ProfileProductGridProps<T extends { id: string }> {
  items: T[];
  /** Shows skeleton cards instead of items. */
  loading: boolean;
  /** What to say when loaded and there's nothing to show. */
  empty: { icon: LineIconName; title: string; description: string };
  /** One card per item at the given column width. */
  renderCard: (item: T, width: number) => ReactNode;
}

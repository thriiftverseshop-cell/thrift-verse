import type { HomeReel } from "@/lib/home-feed";

export interface ReelsRailSectionProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  reels: HomeReel[];
  /** Shows skeleton thumbnails; the section hides itself when loaded and empty. */
  loading: boolean;
  onPressReel: (reel: HomeReel) => void;
}

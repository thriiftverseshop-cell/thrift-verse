import type { OverflowMenuItem } from "@/components/_atomic/molecules";

export interface ProductGalleryProps {
  /** Resolved photo URLs, cover first. */
  images: string[];
  onBack: () => void;
  onShare: () => void;
  saved?: boolean;
  /** Shows the heart; leave out on your own listing. */
  onToggleSave?: () => void;
  /** Owner tools (edit, view on web, delete) behind a three-dot button, top right. */
  menuItems?: OverflowMenuItem[];
}

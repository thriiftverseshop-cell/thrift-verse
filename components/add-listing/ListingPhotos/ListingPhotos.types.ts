export interface ListingPhotosProps {
  /** The cover, ready to display, or null when it's still missing. */
  cover: string | null;
  /** The other photos, ready to display. */
  extras: string[];
  /** How many photos can go in besides the cover. */
  maxExtras: number;
  /** What this category asks for, cover included. */
  min: number;
  /** Picks (or replaces) the cover. */
  onAddCover: () => void;
  /** Picks more photos to go after the cover. */
  onAddMore: () => void;
  /** 0 removes the cover; 1… remove the other photos in order. */
  onRemove: (index: number) => void;
  /** Shown in place of the count line when the cover is missing. */
  error?: string;
}

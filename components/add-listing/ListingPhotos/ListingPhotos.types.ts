export interface ListingPhotosProps {
  /** Cover first, then the extras, ready to display. */
  uris: string[];
  /** Cover included. */
  max: number;
  /** What this category asks for, cover included. */
  min: number;
  onAdd: () => void;
  onRemove: (index: number) => void;
  /** Shown in place of the count line when the cover is missing. */
  error?: string;
}

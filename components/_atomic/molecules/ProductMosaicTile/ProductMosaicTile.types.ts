export interface ProductMosaicTileProps {
  title: string;
  price: number;
  imageUri?: string;
  /** Tile height in px — varies per tile to make the staggered mosaic. */
  height: number;
  /** Whether the heart is filled. */
  saved?: boolean;
  /** Shows the heart. */
  onToggleSave?: () => void;
  onPress: () => void;
}

export interface CreateSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Open the listing form. */
  onListProduct: () => void;
  /** Open the gallery to start a reel. */
  onPostReel: () => void;
}

import type { RefObject } from "react";
import type { ViewInstance } from "react-native";

export interface CreateSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Open the listing form. */
  onListProduct: () => void;
  /** Open the gallery to start a reel. */
  onPostReel: () => void;
  /** What the seller lists: stores list a "product" (default), closets an "item". */
  noun?: "product" | "item";
  /**
   * False when there is nothing to tag yet: the reel row says to list first.
   * The caller still decides where onPostReel goes. Default true.
   */
  canPostReel?: boolean;
  /** The two option rows — the Home guide spotlights them. */
  optionsRef?: RefObject<ViewInstance | null>;
  /** Shown inside the Home guide rather than in its own modal (BottomSheet `preview`). */
  preview?: boolean;
}

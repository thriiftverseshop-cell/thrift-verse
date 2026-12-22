import type { LineIconName } from "@/components/_atomic/atoms";

export interface EmptyStateProps {
  /** Glyph in the grey disc. Default "search". */
  icon?: LineIconName;
  title: string;
  description?: string;
  /**
   * Makes the glyph an add button: a bigger tan disc with an ink "+" badge
   * that runs this on tap. For empty tabs the owner fills themselves (My
   * listings, My reels) — the picture itself says "add one here".
   */
  onAdd?: () => void;
  /** Screen-reader label for the add disc. Default "Add". */
  addLabel?: string;
}

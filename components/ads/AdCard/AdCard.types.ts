import type { Poster, PosterSpot } from "@/lib/posters";

export interface AdCardProps {
  poster: Poster;
  /** The spot it shows in; admin posters count views per spot. */
  spot: PosterSpot;
  width: number;
  height: number;
  /** Null when the poster goes nowhere — it renders without a press state. */
  onPress: (() => void) | null;
  /**
   * Whether the card is the one on screen (the carousel's current page).
   * A view is counted once it has stayed visible for a second.
   */
  visible: boolean;
}

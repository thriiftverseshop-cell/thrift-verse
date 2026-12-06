import type { Poster, PosterSpot } from "@/lib/posters";

export interface HomePromoBannerProps {
  /** Live posters for this spot, campaigns first. Nothing renders when empty. */
  posters: Poster[];
  /** "app_home" on buyer Home, "store_home" on Store Home. */
  spot: PosterSpot;
  /** Tap handler for a poster, or null when it goes nowhere. */
  posterPress: (poster: Poster) => (() => void) | null;
}

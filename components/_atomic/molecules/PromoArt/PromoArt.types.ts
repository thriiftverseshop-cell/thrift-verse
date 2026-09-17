export type PromoArtVariant = "polaroids" | "coins";

export interface PromoArtProps {
  /** polaroids: two tilted photo frames · coins: a stack of Thrift Coins. */
  variant: PromoArtVariant;
  /** Photos for the polaroid frames (first two are used). */
  imageUris?: string[];
}

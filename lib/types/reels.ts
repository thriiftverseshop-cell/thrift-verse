/**
 * Reels (Flow 04) — the shapes `get_reels()` and `get_reel()` return.
 *
 * These mirror `reel_json()` in supabase/migrations/044_reels.sql. Change one
 * and you change the other.
 */

/** Where a tagged item stands, computed server-side (products RLS hides sold rows). */
export type ReelAvailability = "available" | "sold" | "in_review" | "unavailable";

/**
 * What the owner sees on their own reel:
 *   live       public
 *   in_review  posted, waiting for a tagged item to be verified
 *   hidden     the owner hid it
 *   removed    an admin hid or removed it — `moderationReason` says why
 */
export type ReelState = "live" | "in_review" | "hidden" | "removed";

/** Which list the player is scoped to, and therefore which scope it pages. */
export type ReelScope = "for_you" | "following" | "user" | "mine" | "search";

export interface ReelProduct {
  id: string;
  title: string;
  price: number;
  coverImage: string | null;
  condition: string | null;
  category: string | null;
  availability: ReelAvailability;
  /** Taps on this item's card. Only meaningful to the reel's owner. */
  tapCount: number;
}

export interface ReelAuthor {
  id: string;
  name: string | null;
  username: string | null;
  avatar: string | null;
  district: string | null;
  /** Store or closet (048); null from a server without 048 — read as a closet. */
  sellerType: "closet" | "store" | null;
  verified: boolean;
}

/** The Reel studio's totals across every reel you've posted (get_my_reel_stats, 048). */
export interface MyReelStats {
  total: number;
  live: number;
  inReview: number;
  hidden: number;
  removed: number;
  views: number;
  likes: number;
  comments: number;
  /** Taps on tagged item cards. */
  taps: number;
  /** Most item taps (then views); null with no reels. */
  topReelId: string | null;
}

export interface Reel {
  id: string;
  userId: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationMs: number;
  width: number | null;
  height: number | null;
  caption: string;
  createdAt: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  productTapCount: number;
  isLiked: boolean;
  isMine: boolean;
  state: ReelState;
  moderationReason: string | null;
  author: ReelAuthor;
  /** 1–5 items, in card order. */
  products: ReelProduct[];
  /** Owner only, and only from `fetchReel` — distinct people, not plays. */
  uniqueViewers?: number;
}

/** The keyset cursor a feed page continues from. */
export interface ReelCursor {
  createdAt: string;
  id: string;
}

/** A video the seller picked, measured and prepared for upload. */
export interface PreparedVideo {
  uri: string;
  durationMs: number;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  /** Local frame URIs offered as cover options, first frame first. */
  coverFrames: string[];
}

/** Why a picked video can't become a reel — each maps to a screen R4 message. */
export type VideoRejection =
  | "too-short"
  | "too-long"
  | "too-large"
  | "unreadable";

export const REEL_LIMITS = {
  minDurationMs: 3_000,
  maxDurationMs: 90_000,
  /** After compression. A 90 s 1080p clip lands well under this. */
  maxBytes: 80 * 1024 * 1024,
  maxCaption: 300,
  minItems: 1,
  maxItems: 5,
  coverFrameCount: 6,
} as const;

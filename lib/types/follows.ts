/**
 * Follows (migration 047) — the shapes get_follow_stats() and
 * get_follow_list() return, camelCased once in lib/follows.ts.
 */

export type FollowListKind = "followers" | "following";

export interface FollowStats {
  followers: number;
  following: number;
  /** The signed-in viewer follows this account. */
  isFollowing: boolean;
  /** This account follows the signed-in viewer. */
  followsYou: boolean;
  /** New followers in the last 7 days — only on your own stats, else null. */
  newFollowers7d: number | null;
}

/** One person in a Followers / Following list. */
export interface FollowPerson {
  id: string;
  name: string | null;
  username: string | null;
  avatar: string | null;
  sellerType: "closet" | "store" | null;
  verified: boolean;
  district: string | null;
  /** When the follow happened — the list's order and its paging cursor. */
  followedAt: string;
  /** They follow the signed-in viewer back. */
  followsYou: boolean;
}

/** The keyset cursor a list page continues from. */
export interface FollowCursor {
  createdAt: string;
  id: string;
}

import { formatCount } from "@/lib/format-count";
import type { FollowListKind, FollowPerson } from "@/lib/types/follows";

/**
 * How follows read on screen. Pure — no React, no requests.
 */

/**
 * The follower count to show while a follow/unfollow is on its way: the
 * server's number, moved by one when the viewer's follow differs from what
 * the server counted.
 */
export function shownFollowerCount(serverCount: number, serverIsFollowing: boolean, nowFollowing: boolean): number {
  if (nowFollowing === serverIsFollowing) return serverCount;
  return Math.max(0, serverCount + (nowFollowing ? 1 : -1));
}

/** "Store · Kathmandu · Follows you". */
export function personMeta(person: Pick<FollowPerson, "sellerType" | "district" | "followsYou">): string {
  return [person.sellerType === "store" ? "Store" : "Closet", person.district, person.followsYou ? "Follows you" : null]
    .filter(Boolean)
    .join(" · ");
}

/** "Followers · 1.2K", or just "Followers" while the count is unknown. */
export function followTabLabel(kind: FollowListKind, count: number | null): string {
  const label = kind === "followers" ? "Followers" : "Following";
  return count === null ? label : `${label} · ${formatCount(count)}`;
}

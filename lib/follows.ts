import { supabase } from "@/lib/supabase";
import type { FollowCursor, FollowListKind, FollowPerson, FollowStats } from "@/lib/types/follows";

/**
 * Follows — the `follows` table and RPCs from migration 047. Rows are private
 * (you see the ones you're part of); counts and lists come through the RPCs.
 * No React here.
 */

// PostgREST codes for "table / function not in the schema cache" — the
// migration hasn't been applied yet.
const NOT_DEPLOYED = new Set(["PGRST205", "PGRST202"]);

function report(action: string, error: { code?: string }) {
  if (error.code && NOT_DEPLOYED.has(error.code)) {
    console.warn("Follows need supabase/migrations/047_follows.sql applied.");
  } else {
    console.error(`Follows ${action} failed:`, error);
  }
}

/** Everyone the signed-in user follows, newest first. null when they can't be loaded. */
export async function fetchFollowingIds(): Promise<string[] | null> {
  const { data, error } = await supabase.rpc("get_my_following_ids");
  if (error) {
    report("load", error);
    return null;
  }
  return ((data ?? []) as string[]).filter(Boolean);
}

/** Follows or unfollows one account. false when the change didn't stick. */
export async function setFollowing(userId: string, targetId: string, follow: boolean): Promise<boolean> {
  const table = supabase.from("follows");
  const { error } = follow
    ? await table.upsert(
        { follower_id: userId, followee_id: targetId },
        { onConflict: "follower_id,followee_id", ignoreDuplicates: true },
      )
    : await table.delete().eq("follower_id", userId).eq("followee_id", targetId);
  if (error) {
    report(follow ? "follow" : "unfollow", error);
    return false;
  }
  return true;
}

/** Followers / following counts for one account, and how it relates to the viewer. */
export async function fetchFollowStats(userId: string): Promise<FollowStats | null> {
  const { data, error } = await supabase.rpc("get_follow_stats", { p_user_id: userId });
  if (error || !data) {
    if (error) report("stats", error);
    return null;
  }
  const row = data as Record<string, unknown>;
  return {
    followers: Number(row.followers) || 0,
    following: Number(row.following) || 0,
    isFollowing: Boolean(row.is_following),
    followsYou: Boolean(row.follows_you),
    newFollowers7d: row.new_followers_7d === null || row.new_followers_7d === undefined ? null : Number(row.new_followers_7d),
  };
}

function toPerson(row: any): FollowPerson {
  return {
    id: row.id,
    name: row.name ?? null,
    username: row.username ?? null,
    avatar: row.avatar ?? null,
    sellerType: row.seller_type === "store" || row.seller_type === "closet" ? row.seller_type : null,
    verified: Boolean(row.is_verified),
    district: row.district ?? null,
    followedAt: row.followed_at,
    followsYou: Boolean(row.follows_you),
  };
}

/** One page of someone's followers or following, newest follow first. null on failure. */
export async function fetchFollowList(
  userId: string,
  kind: FollowListKind,
  cursor: FollowCursor | null = null,
  limit = 30,
): Promise<FollowPerson[] | null> {
  const { data, error } = await supabase.rpc("get_follow_list", {
    p_user_id: userId,
    p_kind: kind,
    p_cursor_created_at: cursor?.createdAt ?? null,
    p_cursor_id: cursor?.id ?? null,
    p_limit: limit,
  });
  if (error) {
    report("list", error);
    return null;
  }
  return ((data ?? []) as any[]).map(toPerson);
}

/** The cursor that continues the page these people came from. */
export function followCursorOf(people: FollowPerson[]): FollowCursor | null {
  const last = people[people.length - 1];
  return last ? { createdAt: last.followedAt, id: last.id } : null;
}

/** Moves follows made on the phone onto the account, silently. Rows added, or null on failure. */
export async function importFollows(ids: string[]): Promise<number | null> {
  const { data, error } = await supabase.rpc("import_follows", { p_followee_ids: ids });
  if (error) {
    report("import", error);
    return null;
  }
  return Number(data) || 0;
}

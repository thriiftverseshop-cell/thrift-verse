import { supabase } from "@/lib/supabase";
import type {
  MyReelStats,
  Reel,
  ReelAuthor,
  ReelCursor,
  ReelProduct,
  ReelScope,
} from "@/lib/types/reels";

/**
 * Reels — the `reels` tables and RPCs from migrations 044 (and 048: stores
 * post too, authors carry seller_type, Following comes from real follows).
 * No React here.
 *
 * Every read goes through get_reels/get_reel and every write through
 * create_reel/update_reel, because both need to see past products RLS (a sold
 * tagged item still has to draw its "Sold" card) and because the counters are
 * the server's to write, never the client's.
 */

// PostgREST codes for "table / function not in the schema cache" — the
// migration hasn't been applied yet.
const NOT_DEPLOYED = new Set(["PGRST205", "PGRST202"]);

function report(action: string, error: { code?: string; message?: string }) {
  if (error.code && NOT_DEPLOYED.has(error.code)) {
    console.warn("Reels need supabase/migrations/044_reels.sql applied.");
  } else {
    console.error(`Reels ${action} failed:`, error);
  }
}

/** Rows come back as the JSON `reel_json()` built; camelCase them once, here. */
function toReel(row: any): Reel {
  return {
    id: row.id,
    userId: row.user_id,
    videoUrl: row.video_url,
    thumbnailUrl: row.thumbnail_url,
    durationMs: row.duration_ms ?? 0,
    width: row.width ?? null,
    height: row.height ?? null,
    caption: row.caption ?? "",
    createdAt: row.created_at,
    viewCount: row.view_count ?? 0,
    likeCount: row.like_count ?? 0,
    commentCount: row.comment_count ?? 0,
    productTapCount: row.product_tap_count ?? 0,
    isLiked: Boolean(row.is_liked),
    isMine: Boolean(row.is_mine),
    state: row.state ?? "live",
    moderationReason: row.moderation_reason ?? null,
    author: toAuthor(row.author),
    products: (row.products ?? []).map(toReelProduct),
    ...(row.unique_viewers === undefined ? {} : { uniqueViewers: row.unique_viewers }),
  };
}

function toAuthor(author: any): ReelAuthor {
  return {
    id: author?.id ?? "",
    name: author?.name ?? null,
    username: author?.username ?? null,
    avatar: author?.avatar ?? null,
    district: author?.district ?? null,
    sellerType: author?.seller_type === "store" || author?.seller_type === "closet" ? author.seller_type : null,
    verified: Boolean(author?.is_verified),
  };
}

function toReelProduct(product: any): ReelProduct {
  return {
    id: product.id,
    title: product.title ?? "",
    price: Number(product.price ?? 0),
    coverImage: product.cover_image ?? null,
    condition: product.condition ?? null,
    category: product.category ?? null,
    availability: product.availability ?? "unavailable",
    tapCount: product.tap_count ?? 0,
  };
}

export interface FetchReelsOptions {
  scope?: ReelScope;
  /** 'following' and 'user' scopes only — whose reels to include. */
  userIds?: string[];
  /** 'search' scope only. */
  query?: string;
  /** Page after this row; omit for the first page. */
  cursor?: ReelCursor | null;
  limit?: number;
}

/**
 * One page of reels, newest first. `null` means the page couldn't be loaded
 * (offline, or the migration isn't applied) — an empty array means there are
 * genuinely none, which is a different screen.
 */
export async function fetchReels(options: FetchReelsOptions = {}): Promise<Reel[] | null> {
  const { scope = "for_you", userIds, query, cursor, limit = 8 } = options;

  const { data, error } = await supabase.rpc("get_reels", {
    p_scope: scope,
    p_user_ids: userIds ?? null,
    p_query: query ?? null,
    p_cursor_created_at: cursor?.createdAt ?? null,
    p_cursor_id: cursor?.id ?? null,
    p_limit: limit,
  });

  if (error) {
    report(`load (${scope})`, error);
    return null;
  }
  return ((data ?? []) as any[]).map(toReel);
}

/** Totals across every reel the signed-in user posted — the Reel studio. null on failure. */
export async function fetchMyReelStats(): Promise<MyReelStats | null> {
  const { data, error } = await supabase.rpc("get_my_reel_stats");
  if (error || !data) {
    if (error) {
      if (error.code && NOT_DEPLOYED.has(error.code)) {
        console.warn("Reel studio needs supabase/migrations/048_store_reels.sql applied.");
      } else {
        report("stats", error);
      }
    }
    return null;
  }
  const row = data as Record<string, unknown>;
  const count = (key: string) => Number(row[key]) || 0;
  return {
    total: count("total"),
    live: count("live"),
    inReview: count("in_review"),
    hidden: count("hidden"),
    removed: count("removed"),
    views: count("views"),
    likes: count("likes"),
    comments: count("comments"),
    taps: count("taps"),
    topReelId: typeof row.top_reel_id === "string" ? row.top_reel_id : null,
  };
}

/** The cursor that continues the page these reels came from. */
export function cursorOf(reels: Reel[]): ReelCursor | null {
  const last = reels[reels.length - 1];
  return last ? { createdAt: last.createdAt, id: last.id } : null;
}

/**
 * One reel by id — deep links, the details sheet, the owner's details screen.
 * `null` covers both "no such reel" and "not visible to you", which share a
 * screen (V6b, "This reel isn't available").
 */
export async function fetchReel(reelId: string): Promise<Reel | null> {
  const { data, error } = await supabase.rpc("get_reel", { p_reel_id: reelId });
  if (error) {
    report("load one", error);
    return null;
  }
  return data ? toReel(data) : null;
}

export interface CreateReelInput {
  videoUrl: string;
  videoKey: string;
  thumbnailUrl: string;
  thumbnailKey: string;
  durationMs: number;
  productIds: string[];
  caption?: string;
  width?: number | null;
  height?: number | null;
}

/**
 * Posts the reel and its tags in one call. Throws with the server's own
 * message ("Tag 1 to 5 of your own listings", "You can only tag your own
 * listings that are still for sale") so the screen can show it as-is.
 */
export async function createReel(input: CreateReelInput): Promise<string> {
  const { data, error } = await supabase.rpc("create_reel", {
    p_video_url: input.videoUrl,
    p_video_key: input.videoKey,
    p_thumbnail_url: input.thumbnailUrl,
    p_thumbnail_key: input.thumbnailKey,
    p_duration_ms: Math.round(input.durationMs),
    p_product_ids: input.productIds,
    p_caption: input.caption ?? "",
    p_width: input.width ?? null,
    p_height: input.height ?? null,
  });

  if (error) {
    report("create", error);
    throw new Error(error.message || "Couldn't post your reel");
  }
  return data as string;
}

/** Caption and tags only — the video is fixed once posted. */
export async function updateReel(
  reelId: string,
  changes: { caption?: string; productIds?: string[] }
): Promise<Reel | null> {
  const { data, error } = await supabase.rpc("update_reel", {
    p_reel_id: reelId,
    p_caption: changes.caption ?? null,
    p_product_ids: changes.productIds ?? null,
  });

  if (error) {
    report("update", error);
    throw new Error(error.message || "Couldn't save your changes");
  }
  return data ? toReel(data) : null;
}

/** The owner's own hide switch — the one column they may write directly. */
export async function setReelHidden(reelId: string, hidden: boolean): Promise<boolean> {
  const { error } = await supabase
    .from("reels")
    .update({ hidden_by_owner: hidden })
    .eq("id", reelId);
  if (error) {
    report(hidden ? "hide" : "unhide", error);
    return false;
  }
  return true;
}

/** Deletes the reel. Its tags, likes and views go with it (ON DELETE CASCADE). */
export async function deleteReel(reelId: string): Promise<boolean> {
  const { error } = await supabase.from("reels").delete().eq("id", reelId);
  if (error) {
    report("delete", error);
    return false;
  }
  return true;
}

/** Likes or unlikes. false when the change didn't stick, so the UI can roll back. */
export async function setReelLiked(
  userId: string,
  reelId: string,
  liked: boolean
): Promise<boolean> {
  const table = supabase.from("reel_likes");
  const { error } = liked
    ? await table.upsert(
        { user_id: userId, reel_id: reelId },
        { onConflict: "user_id,reel_id", ignoreDuplicates: true }
      )
    : await table.delete().eq("user_id", userId).eq("reel_id", reelId);
  if (error) {
    report(liked ? "like" : "unlike", error);
    return false;
  }
  return true;
}

/**
 * Counts a view. Fire-and-forget: the server ignores the owner's own views,
 * guests, and a repeat from the same viewer on the same day.
 */
export async function recordReelView(reelId: string): Promise<void> {
  const { error } = await supabase.rpc("record_reel_view", { p_reel_id: reelId });
  if (error) report("view", error);
}

/** Counts a tap on one of the reel's product cards. */
export async function recordReelProductTap(reelId: string, productId: string): Promise<void> {
  const { error } = await supabase.rpc("record_reel_product_tap", {
    p_reel_id: reelId,
    p_product_id: productId,
  });
  if (error) report("tap", error);
}

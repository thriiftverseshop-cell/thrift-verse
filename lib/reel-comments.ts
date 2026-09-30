import { supabase } from "@/lib/supabase";

/**
 * Reel comments and reports — the `reel_comments` and `reel_reports` tables
 * from migration 045. No React here.
 *
 * Shaped like product comments: buyer questions at the top level, one reply
 * deep, and only the reel's owner may reply (a trigger enforces both).
 */

const NOT_DEPLOYED = new Set(["PGRST205", "PGRST202"]);

function report(action: string, error: { code?: string }) {
  if (error.code && NOT_DEPLOYED.has(error.code)) {
    console.warn("Reel comments need supabase/migrations/045_reel_comments.sql applied.");
  } else {
    console.error(`Reel comments ${action} failed:`, error);
  }
}

export interface ReelCommentAuthor {
  id: string;
  name: string | null;
  username: string | null;
  avatar: string | null;
}

export interface ReelCommentReply {
  id: string;
  body: string;
  createdAt: string;
  author: ReelCommentAuthor;
  isMine: boolean;
}

export interface ReelComment extends ReelCommentReply {
  /** The closet's answer, when they've given one. */
  replies: ReelCommentReply[];
}

/** Why someone reported a reel — the five reasons the sheet offers (C3). */
export type ReelReportReason =
  | "not_the_item"
  | "counterfeit"
  | "offensive"
  | "not_theirs"
  | "spam";

function toAuthor(author: any): ReelCommentAuthor {
  return {
    id: author?.id ?? "",
    name: author?.name ?? null,
    username: author?.username ?? null,
    avatar: author?.avatar ?? null,
  };
}

function toReply(row: any): ReelCommentReply {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    author: toAuthor(row.author),
    isMine: Boolean(row.is_mine),
  };
}

/** Questions newest first, each with the closet's reply. null when it fails. */
export async function fetchReelComments(
  reelId: string,
  options: { limit?: number; offset?: number } = {}
): Promise<ReelComment[] | null> {
  const { data, error } = await supabase.rpc("get_reel_comments", {
    p_reel_id: reelId,
    p_limit: options.limit ?? 30,
    p_offset: options.offset ?? 0,
  });

  if (error) {
    report("load", error);
    return null;
  }

  return ((data ?? []) as any[]).map((row) => ({
    ...toReply(row),
    replies: (row.replies ?? []).map(toReply),
  }));
}

/**
 * Asks a question, or answers one when `parentId` is given. Throws with the
 * server's message so the sheet can show it — "Only the closet that posted the
 * reel can reply" is worth reading.
 */
export async function addReelComment(
  reelId: string,
  userId: string,
  body: string,
  parentId?: string
): Promise<ReelComment> {
  const { data, error } = await supabase
    .from("reel_comments")
    .insert({ reel_id: reelId, user_id: userId, body: body.trim(), parent_id: parentId ?? null })
    .select("id, body, created_at, author:profiles!user_id(id, name, store_username, profile_image)")
    .single();

  if (error) {
    report("post", error);
    throw new Error(error.message || "Couldn't post your comment");
  }

  const row = data as any;
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    author: {
      id: row.author?.id ?? userId,
      name: row.author?.name ?? null,
      username: row.author?.store_username ?? null,
      avatar: row.author?.profile_image ?? null,
    },
    isMine: true,
    replies: [],
  };
}

/** The author or the reel's owner can delete a comment. */
export async function deleteReelComment(commentId: string): Promise<boolean> {
  const { error } = await supabase.from("reel_comments").delete().eq("id", commentId);
  if (error) {
    report("delete", error);
    return false;
  }
  return true;
}

/**
 * Files a report. One per person per reel — a second one hits the primary key,
 * which we treat as already reported rather than as an error worth showing.
 */
export async function reportReel(
  reelId: string,
  reporterId: string,
  reason: ReelReportReason,
  note?: string
): Promise<boolean> {
  const { error } = await supabase.from("reel_reports").upsert(
    {
      reel_id: reelId,
      reporter_id: reporterId,
      reason,
      note: note?.trim() || null,
    },
    { onConflict: "reel_id,reporter_id" }
  );

  if (error) {
    report("report", error);
    return false;
  }
  return true;
}

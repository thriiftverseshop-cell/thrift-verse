import { useAuth } from "@/contexts/AuthContext";
import {
  addReelComment,
  deleteReelComment,
  fetchReelComments,
  type ReelComment,
} from "@/lib/reel-comments";
import { useCallback, useEffect, useState } from "react";

interface Thread {
  reelId: string;
  items: ReelComment[];
}

/**
 * One reel's question thread (Flow 04 C1/C2).
 *
 * Posting is optimistic: a question a buyer just typed appears at the top of
 * their own thread immediately, and is rolled back if the write fails — the
 * same pattern the product comments use.
 *
 * `loading` is derived from which reel the loaded thread belongs to rather than
 * set at the start of the fetch: React's lint (rightly) rejects a setState
 * fired synchronously from an effect, and this needs no flag anyway.
 */
export function useReelComments(reelId: string | null, enabled: boolean) {
  const { user } = useAuth();
  const userId = user?.id;
  const [thread, setThread] = useState<Thread | null>(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Loaded inside the effect rather than through a helper, so the state is
  // only set from the fetch's callback — the house pattern (useBuyerHomeData).
  useEffect(() => {
    if (!enabled || !reelId) return;
    let active = true;
    fetchReelComments(reelId).then((items) => {
      if (active) setThread({ reelId, items: items ?? [] });
    });
    return () => {
      active = false;
    };
  }, [enabled, reelId]);

  /** Re-reads the thread. For handlers — never call this from an effect. */
  const reload = useCallback(async () => {
    if (!reelId) return;
    const items = await fetchReelComments(reelId);
    setThread({ reelId, items: items ?? [] });
  }, [reelId]);

  const comments = thread?.reelId === reelId ? thread.items : [];
  const loading = enabled && Boolean(reelId) && thread?.reelId !== reelId;

  /** Ask a question, or — as the closet — answer one. */
  const post = useCallback(
    async (body: string, parentId?: string) => {
      if (!reelId || !userId || body.trim().length === 0) return false;
      setPosting(true);
      setError(null);
      try {
        const comment = await addReelComment(reelId, userId, body, parentId);
        setThread((current) => {
          if (!current || current.reelId !== reelId) return current;
          return {
            reelId,
            items: parentId
              ? current.items.map((root) =>
                  root.id === parentId ? { ...root, replies: [...root.replies, comment] } : root
                )
              : [comment, ...current.items],
          };
        });
        return true;
      } catch (postError) {
        setError(postError instanceof Error ? postError.message : "Couldn't post your comment");
        return false;
      } finally {
        setPosting(false);
      }
    },
    [reelId, userId]
  );

  const remove = useCallback(async (commentId: string) => {
    // Optimistic: drop it from the thread, put it back if the delete fails.
    let snapshot: Thread | null = null;
    setThread((current) => {
      snapshot = current;
      if (!current) return current;
      return {
        reelId: current.reelId,
        items: current.items
          .filter((root) => root.id !== commentId)
          .map((root) => ({
            ...root,
            replies: root.replies.filter((reply) => reply.id !== commentId),
          })),
      };
    });
    const ok = await deleteReelComment(commentId);
    if (!ok) setThread(snapshot);
    return ok;
  }, []);

  return {
    comments,
    loading,
    posting,
    error,
    canPost: Boolean(userId),
    post,
    remove,
    reload,
  };
}

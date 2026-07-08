import { useAuth } from "@/contexts/AuthContext";
import {
  addProductComment,
  deleteProductComment,
  getProductComments,
} from "@/lib/database-helpers";
import { ProductCommentWithAuthor } from "@/lib/types/database";
import { useAppSelector } from "@/store/hooks";
import { useCallback, useEffect, useRef, useState } from "react";

const PAGE_SIZE = 20;

/**
 * Loads a product's comments (top-level + seller replies) with pull-to-refresh,
 * offset pagination, and optimistic post/remove. Modeled on
 * app/order/hooks/useOrderDetail.ts. Bump `refreshTrigger` to force a reload
 * (e.g. from the product screen's pull-to-refresh).
 */
export function useProductComments(productId: string, refreshTrigger = 0) {
  const { user } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);

  const [comments, setComments] = useState<ProductCommentWithAuthor[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [posting, setPosting] = useState(false);

  // Refs guard against stale closures during rapid paginate/refresh.
  const pageRef = useRef(0);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);

  const fetchPage = useCallback(
    async (page: number, reset: boolean) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      try {
        const res = await getProductComments(
          productId,
          PAGE_SIZE,
          page * PAGE_SIZE,
        );
        if (res.success) {
          hasMoreRef.current = res.data.length === PAGE_SIZE;
          setCount(res.count);
          setComments((prev) => {
            const merged = reset ? res.data : [...prev, ...res.data];
            // De-dupe by id — offset paging + fresh inserts can repeat rows.
            const seen = new Set<string>();
            return merged.filter((c) => {
              if (seen.has(c.id)) return false;
              seen.add(c.id);
              return true;
            });
          });
          pageRef.current = page;
        }
      } finally {
        fetchingRef.current = false;
      }
    },
    [productId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    pageRef.current = 0;
    hasMoreRef.current = true;
    await fetchPage(0, true);
    setLoading(false);
  }, [fetchPage]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, refreshTrigger]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    pageRef.current = 0;
    hasMoreRef.current = true;
    await fetchPage(0, true);
    setRefreshing(false);
  }, [fetchPage]);

  const loadMore = useCallback(async () => {
    if (!hasMoreRef.current || fetchingRef.current || loadingMore) return;
    setLoadingMore(true);
    await fetchPage(pageRef.current + 1, false);
    setLoadingMore(false);
  }, [fetchPage, loadingMore]);

  /** Post a top-level comment, or a seller reply when parentId is set. */
  const post = useCallback(
    async (
      body: string,
      parentId?: string | null,
    ): Promise<{ success: boolean; error?: string }> => {
      const text = body.trim();
      if (!text || !user) return { success: false };
      setPosting(true);

      const tempId = `temp-${Date.now()}`;
      const optimistic: ProductCommentWithAuthor = {
        id: tempId,
        product_id: productId,
        user_id: user.id,
        parent_id: parentId ?? null,
        body: text,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        author: profile
          ? {
              id: profile.id,
              name: profile.name,
              store_username: profile.store_username,
              profile_image: profile.profile_image,
            }
          : null,
        replies: [],
      };

      if (parentId) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === parentId
              ? { ...c, replies: [...(c.replies ?? []), optimistic] }
              : c,
          ),
        );
      } else {
        setComments((prev) => [optimistic, ...prev]);
        setCount((n) => n + 1);
      }

      const res = await addProductComment({ productId, body: text, parentId });
      setPosting(false);

      if (res.success && res.data) {
        const real: ProductCommentWithAuthor = { ...res.data, replies: [] };
        if (parentId) {
          setComments((prev) =>
            prev.map((c) =>
              c.id === parentId
                ? {
                    ...c,
                    replies: (c.replies ?? []).map((r) =>
                      r.id === tempId ? real : r,
                    ),
                  }
                : c,
            ),
          );
        } else {
          setComments((prev) => prev.map((c) => (c.id === tempId ? real : c)));
        }
        return { success: true };
      }

      // Rollback the optimistic row on failure.
      if (parentId) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === parentId
              ? {
                  ...c,
                  replies: (c.replies ?? []).filter((r) => r.id !== tempId),
                }
              : c,
          ),
        );
      } else {
        setComments((prev) => prev.filter((c) => c.id !== tempId));
        setCount((n) => Math.max(0, n - 1));
      }
      return { success: false, error: res.error };
    },
    [productId, user, profile],
  );

  /** Delete a comment (or a reply, when parentId is set). Optimistic. */
  const remove = useCallback(
    async (commentId: string, parentId?: string | null): Promise<boolean> => {
      let snapshot: ProductCommentWithAuthor[] = [];
      setComments((prev) => {
        snapshot = prev;
        if (parentId) {
          return prev.map((c) =>
            c.id === parentId
              ? {
                  ...c,
                  replies: (c.replies ?? []).filter((r) => r.id !== commentId),
                }
              : c,
          );
        }
        return prev.filter((c) => c.id !== commentId);
      });
      if (!parentId) setCount((n) => Math.max(0, n - 1));

      const ok = await deleteProductComment(commentId);
      if (!ok) {
        setComments(snapshot); // rollback
        if (!parentId) setCount((n) => n + 1);
        return false;
      }
      return true;
    },
    [],
  );

  return {
    comments,
    count,
    loading,
    refreshing,
    loadingMore,
    posting,
    hasMore: hasMoreRef.current,
    onRefresh,
    loadMore,
    post,
    remove,
  };
}

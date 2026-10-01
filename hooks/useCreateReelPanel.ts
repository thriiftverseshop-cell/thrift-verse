import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useMyReels } from "@/hooks/useMyReels";
import { useReelPicker } from "@/hooks/useReelPicker";
import { countTaggableListings } from "@/lib/reel-tagging";
import type { Reel } from "@/lib/types/reels";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

interface Taggable {
  userId: string;
  /** null when the count couldn't be loaded — posting is still offered. */
  count: number | null;
}

/**
 * The Reel side of the store Create tab: whether there's anything to tag, the
 * gallery picker, and the store's recent reels — with the reel that was just
 * posted singled out when the seller lands back here from the posting screen.
 */
export function useCreateReelPanel() {
  const { user } = useAuth();
  const userId = user?.id;
  const toast = useToast();
  const myReels = useMyReels(true);
  const picker = useReelPicker();
  const [taggable, setTaggable] = useState<Taggable | null>(null);

  const loadCount = useCallback(async () => {
    if (!userId) return;
    const count = await countTaggableListings(userId);
    setTaggable({ userId, count });
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadCount();
    }, [loadCount]),
  );

  // "Just posted": the newest reel changed to one newer than the last we saw.
  // Compared during render; the baseline is whatever was there on first load.
  const top: Reel | null = myReels.loading ? null : (myReels.reels[0] ?? null);
  const [seenTop, setSeenTop] = useState<{ id: string | null; createdAt: string | null } | undefined>(undefined);
  const [justPosted, setJustPosted] = useState<Reel | null>(null);
  if (!myReels.loading && (top?.id ?? null) !== (seenTop?.id ?? null)) {
    const isNewer = seenTop !== undefined && top !== null && (!seenTop.createdAt || top.createdAt > seenTop.createdAt);
    setSeenTop({ id: top?.id ?? null, createdAt: top?.createdAt ?? null });
    if (isNewer) setJustPosted(top);
  } else if (!myReels.loading && seenTop === undefined) {
    setSeenTop({ id: top?.id ?? null, createdAt: top?.createdAt ?? null });
  }

  // Announce each new reel once, however often the toast context re-renders.
  const announcedId = useRef<string | null>(null);
  useEffect(() => {
    if (!justPosted || announcedId.current === justPosted.id) return;
    announcedId.current = justPosted.id;
    toast.success(
      justPosted.state === "live" ? "Reel posted — it's live in Reels" : "Reel posted — it goes live once your item is approved",
    );
  }, [justPosted, toast]);

  const current = taggable?.userId === userId ? taggable : null;

  return {
    /** Still checking whether there's anything to tag. */
    checking: current === null,
    /** No listing is for sale, so a reel would have nothing to sell. */
    nothingToTag: current !== null && current.count === 0,
    reels: myReels.reels,
    justPostedId: justPosted?.id ?? null,
    picker,
  };
}

import { useAuth } from "@/contexts/AuthContext";
import { FOLLOW_AUTH_PROMPT, useFollows } from "@/hooks/useFollows";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { useSavedProducts } from "@/hooks/useSavedProducts";
import { creatorParams, Events, track } from "@/lib/analytics/events";
import { storeUrlFor } from "@/lib/open-store";
import type { Reel, ReelProduct } from "@/lib/types/reels";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Share } from "react-native";

/** Copy for the sign-in prompt a guest sees after tapping like or save. */
export const REEL_AUTH_PROMPT = {
  title: "Sign in to like reels",
  description:
    "Likes tell closets what to post more of, and your saved finds follow you to your next phone. Watching stays open to everyone.",
};

/**
 * Everything a reel's overlay can do, shared by the Reels tab and the player
 * a link or a grid opens — so a reel behaves the same wherever it's watched.
 */
export function useReelActions() {
  const router = useRouter();
  const { user } = useAuth();
  const openExplore = useOpenExplore();
  const hearts = useSavedProducts();
  const follows = useFollows();
  // Which sign-in prompt is up — Follow gets its own copy, not "like reels".
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(REEL_AUTH_PROMPT);
  const [infoReel, setInfoReel] = useState<Reel | null>(null);

  const requireAccount = useCallback(
    (action: () => void, prompt: typeof REEL_AUTH_PROMPT = REEL_AUTH_PROMPT) => {
      if (!user?.id) {
        setAuthPrompt(prompt);
        setAuthPromptOpen(true);
        return;
      }
      action();
    },
    [user?.id]
  );

  /** Saving a reel saves the item it sells, so it lands in Me → Saved. */
  const saveFirstProduct = useCallback(
    (reel: Reel) => {
      const product = reel.products[0];
      if (product) hearts.toggleSave(product.id, product);
    },
    [hearts]
  );

  const share = useCallback(async (reel: Reel) => {
    const handle = reel.author.username;
    const item = reel.products[0]?.title;
    const result = await Share.share({
      message: [
        item ? `${item} on Thriftverse` : "A find on Thriftverse",
        handle ? `from @${handle}` : null,
        handle ? storeUrlFor(handle) : null,
      ]
        .filter(Boolean)
        .join(" · "),
    });
    if (result.action === Share.sharedAction) {
      track(Events.REEL_SHARED, {
        ...creatorParams(),
        share_target: "reel",
        item_id: reel.products[0]?.id,
        share_channel: result.activityType ?? "system_share",
      });
    }
  }, []);

  const openAuthor = useCallback(
    (reel: Reel) => {
      router.push(`/store/${reel.userId}` as never);
    },
    [router]
  );

  const openProduct = useCallback(
    (reel: Reel, product: ReelProduct) => {
      router.push(`/product/${product.id}` as never);
    },
    [router]
  );

  /** A sold item has no page to open, so offer the category instead (V3). */
  const seeSimilar = useCallback(
    (_reel: Reel, product: ReelProduct) => {
      openExplore(product.category ?? undefined);
    },
    [openExplore]
  );

  const toggleFollow = useCallback(
    (reel: Reel) => {
      requireAccount(() => follows.toggleFollow(reel.userId), FOLLOW_AUTH_PROMPT);
    },
    [follows, requireAccount]
  );

  return {
    savedIds: hearts.savedIds,
    followedIds: follows.followedIds,
    /** True once this account's follows are known — the Following feed waits for it. */
    followsReady: follows.ready,
    /** The reel whose details sheet is open, if any. */
    infoReel,
    openInfo: setInfoReel,
    closeInfo: () => setInfoReel(null),
    authPromptOpen,
    /** The prompt's title and description (kept while it animates out). */
    authPrompt,
    closeAuthPrompt: () => setAuthPromptOpen(false),
    requireAccount,
    saveFirstProduct: (reel: Reel) => requireAccount(() => saveFirstProduct(reel)),
    share,
    openAuthor,
    openProduct,
    seeSimilar,
    toggleFollow,
    isSignedIn: Boolean(user?.id),
  };
}

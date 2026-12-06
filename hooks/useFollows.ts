import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { loadFollows, toggleFollow as toggleFollowThunk } from "@/store/followsSlice";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useState } from "react";

const NONE: string[] = [];

/** Copy for the sign-in prompt a guest sees after tapping Follow. */
export const FOLLOW_AUTH_PROMPT = {
  title: "Sign in to follow",
  description: "Follow closets and stores to see their new pieces and reels first.",
};

/** Copy for the sign-in prompt a guest sees after tapping a Followers / Following count. */
export const FOLLOW_LIST_AUTH_PROMPT = {
  title: "Sign in to see who follows",
  description: "Followers and following lists are for Thriftverse members.",
};

/**
 * Follow buttons and the Following count. Every screen that calls this shares
 * one list (store/followsSlice), so following a store from a reel already
 * shows "Following" in Explore and on its profile. Guests get a sign-in
 * prompt (followPromptOpen) instead; your own account can't be followed.
 */
export function useFollows() {
  const { user } = useAuth();
  const userId = user?.id;
  const dispatch = useAppDispatch();
  const toast = useToast();
  const follows = useAppSelector((state) => state.follows);
  const [followPromptOpen, setFollowPromptOpen] = useState(false);

  useEffect(() => {
    if (userId) dispatch(loadFollows({ userId }));
  }, [userId, dispatch]);

  const mine = userId !== undefined && follows.userId === userId;
  const followedIds = mine ? follows.ids : NONE;

  const isFollowing = useCallback((targetId: string) => followedIds.includes(targetId), [followedIds]);

  const toggleFollow = useCallback(
    (targetId: string) => {
      if (!userId) {
        setFollowPromptOpen(true);
        return;
      }
      if (targetId === userId) return;
      const follow = !followedIds.includes(targetId);
      if (follow) Haptics.selectionAsync().catch(() => {});
      dispatch(toggleFollowThunk({ userId, targetId, follow }))
        .unwrap()
        .then(() => track(follow ? Events.FOLLOW : Events.UNFOLLOW))
        .catch(() => toast.error(follow ? "Couldn't follow. Try again." : "Couldn't unfollow. Try again."));
    },
    [userId, followedIds, dispatch, toast],
  );

  return {
    followedIds,
    count: followedIds.length,
    /** True once the follows have loaded (or failed) for this user. */
    ready: mine && (follows.status === "ready" || follows.status === "unavailable"),
    isFollowing,
    toggleFollow,
    reload: () => {
      if (userId) dispatch(loadFollows({ userId, force: true }));
    },
    followPromptOpen,
    closeFollowPrompt: () => setFollowPromptOpen(false),
  };
}

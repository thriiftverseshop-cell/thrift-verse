import { useAuth } from "@/contexts/AuthContext";
import { useFollows } from "@/hooks/useFollows";
import { useFollowStats } from "@/hooks/useFollowStats";
import { creatorParams, Events, track } from "@/lib/analytics/events";
import { getProductsByStoreId, getUserProfile } from "@/lib/database-helpers";
import { profileRoleLabel } from "@/lib/profile-role";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { listingStatus } from "@/lib/listing-status";
import { storeUrlFor } from "@/lib/open-store";
import { fetchReels } from "@/lib/reels";
import type { Product, Profile } from "@/lib/types/database";
import type { Reel } from "@/lib/types/reels";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Share } from "react-native";

/** Not found is permanent; a network miss is worth a retry. */
export type PublicClosetError = "not_found" | "network" | null;

/**
 * Everything loaded for one closet, tagged with whose it is: opening a second
 * closet from a reel leaves this behind rather than showing its listings under
 * the new name.
 */
interface ClosetState {
  id: string;
  profile: Profile | null;
  /** null until the first load lands. */
  listings: Product[] | null;
  reels: Reel[];
  error: PublicClosetError;
}

const EMPTY = (id: string): ClosetState => ({
  id,
  profile: null,
  listings: null,
  reels: [],
  error: null,
});

/**
 * Someone else's closet or store: who they are, what they have for sale, and
 * their reels. Listings still in review (or rejected) belong to the owner's
 * own Profile tab — visitors only ever see live and sold pieces.
 */
export function usePublicCloset(closetId: string | undefined) {
  const { user } = useAuth();
  const follows = useFollows();
  const followStats = useFollowStats(closetId);
  const reelsEnabled = useFeatureFlag(FeatureFlags.REELS);
  const influencerEnabled = useFeatureFlag(FeatureFlags.INFLUENCER);

  const [state, setState] = useState<ClosetState | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Each part lands as it arrives, so the header shows while the grid loads.
  const merge = useCallback((id: string, patch: Partial<ClosetState>) => {
    setState((prev) => ({ ...(prev?.id === id ? prev : EMPTY(id)), ...patch, id }));
  }, []);

  const load = useCallback(async () => {
    if (!closetId) return;
    const result = await getUserProfile(closetId);
    if (!result.success || !result.data) {
      // A failed refresh keeps what's on screen — only the error is new.
      merge(closetId, {
        error: (result as { notFound?: boolean }).notFound ? "not_found" : "network",
      });
      return;
    }
    const profile = result.data as Profile;
    merge(closetId, { profile, error: null });

    // An unverified store's pieces are hidden from buyers (listing_visible,
    // migration 050) — its page shows why instead of a grid.
    if (profile.listing_visible === false && user?.id !== closetId) {
      merge(closetId, { listings: [] });
    } else {
      const products = await getProductsByStoreId({ storeId: closetId, limit: 100 });
      merge(closetId, {
        listings: (products.data ?? []).filter((product) => {
          const status = listingStatus(product);
          return status === "active" || status === "sold";
        }),
      });
    }

    if (reelsEnabled) {
      const found = await fetchReels({ scope: "user", userIds: [closetId], limit: 30 });
      if (found) merge(closetId, { reels: found });
    }
  }, [closetId, reelsEnabled, merge, user?.id]);

  // Reloads on focus too, so coming back from a listing shows it as sold.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  // Anything held for a different closet is somebody else's — ignore it.
  const current = state?.id === closetId ? state : null;
  const profile = current?.profile ?? null;

  // Once per closet per visit; every focus reloads the profile. Closets and
  // stores share this screen, so both count as store_viewed.
  const viewedId = useRef<string | null>(null);
  const loadedId = profile ? closetId : undefined;
  const isOwnCloset = Boolean(user?.id && user.id === closetId);
  useEffect(() => {
    if (!loadedId || isOwnCloset || viewedId.current === loadedId) return;
    viewedId.current = loadedId;
    track(Events.STORE_VIEWED);
  }, [loadedId, isOwnCloset]);
  const listings = current?.listings ?? [];
  const sold = listings.filter((product) => listingStatus(product) === "sold").length;

  return {
    profile,
    /** Live first, then the sold ones — a closet leads with what's still there. */
    listings: listings
      .slice()
      .sort(
        (a, b) =>
          (listingStatus(a) === "sold" ? 1 : 0) - (listingStatus(b) === "sold" ? 1 : 0),
      ),
    reels: current?.reels ?? [],
    reelsEnabled,
    loading: current?.listings == null && !current?.error,
    error: current?.error ?? null,
    refreshing,
    refresh,
    retry: load,

    /** An unverified store seen by anyone but its owner — nothing to show yet. */
    hiddenFromBuyers: profile?.listing_visible === false && user?.id !== closetId,
    isSignedIn: Boolean(user?.id),
    /** Your own closet, reached from a reel or a product — no Follow button. */
    isSelf: Boolean(user?.id && user.id === closetId),
    following: closetId ? follows.isFollowing(closetId) : false,
    toggleFollow: () => {
      if (closetId) follows.toggleFollow(closetId);
    },
    /** A guest tapped Follow — the sign-in prompt. */
    followPromptOpen: follows.followPromptOpen,
    closeFollowPrompt: follows.closeFollowPrompt,
    /** They follow you back. */
    followsYou: followStats.followsYou,

    name: profile?.name ?? "",
    handle: profile?.store_username ?? null,
    roleLabel: profileRoleLabel(profile?.seller_type, influencerEnabled && profile?.is_influencer),
    district: profile?.seller_data?.district ?? null,
    stats: {
      listings: listings.length - sold,
      sold,
      followers: followStats.followers,
      following: followStats.following,
    },

    share: async () => {
      if (!profile?.store_username) return;
      const noun = profile.seller_type === "store" ? "store" : "closet";
      const result = await Share.share({
        message: `Check out ${profile.name}'s ${noun} on Thriftverse: ${storeUrlFor(profile.store_username)}`,
      });
      if (result.action === Share.sharedAction) {
        track(Events.STORE_SHARED, { ...creatorParams(), share_target: "store", seller_id: profile.id, share_channel: result.activityType ?? "system_share" });
      }
    },
  };
}

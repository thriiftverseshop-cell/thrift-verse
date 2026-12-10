import { useAuth } from "@/contexts/AuthContext";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { useAppSelector } from "@/store/hooks";

/** Signed-in store accounts — they get the store (Seller view) screens. */
export function useIsStoreAccount(): boolean {
  const { isGuest } = useAuth();
  const sellerType = useAppSelector((state) => state.profile.profile?.seller_type);
  return !isGuest && sellerType === "store";
}

/** The influencer program is switched on (feature flag "influencer"). */
export function useInfluencerEnabled(): boolean {
  return useFeatureFlag(FeatureFlags.INFLUENCER);
}

/**
 * Signed-in accounts an admin approved as influencers (migration 080), while
 * the influencer flag is on. With it off they're treated like everyone else.
 */
export function useIsInfluencer(): boolean {
  const { isGuest } = useAuth();
  const enabled = useInfluencerEnabled();
  const isInfluencer = useAppSelector((state) => state.profile.profile?.is_influencer === true);
  return enabled && !isGuest && isInfluencer;
}

/**
 * Which design the app renders: the Flow 01 closet layout (tab bar, Home,
 * Profile, Settings…) or the store screens. Closet accounts, guests and
 * accounts with no seller_type yet get Flow 01; store accounts keep the store
 * screens. There is no Buyer view for stores — the closest they get is their
 * own public profile (/store/[id]), the page buyers see.
 *
 * Influencers are the exception: they pick Buyer view (closet layout) or
 * Seller view (store layout) themselves, saved per account as ui.homeMode.
 * Until that's read, they get the layout their account type gives.
 */
export function useIsClosetLayout(): boolean {
  const { isGuest } = useAuth();
  const isStoreAccount = useIsStoreAccount();
  const isInfluencer = useIsInfluencer();
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  if (isInfluencer && homeMode) return homeMode === "buyer";
  return isGuest || !isStoreAccount;
}

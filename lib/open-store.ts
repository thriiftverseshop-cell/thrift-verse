import { openStoreRoute } from "@/constants/open-store";
import { getStoreSignupDraft } from "./open-store-draft";
import { supabase } from "./supabase";
import type { Profile } from "./types/database";

/**
 * Public storefront host. Stores are served from their own subdomain — the same
 * format `StoreLinkCard` links to — which is why the username must be a valid
 * DNS label.
 */
export const STORE_DOMAIN = "thriftverse.shop";

export function storeUrlFor(username: string): string {
  return `https://${username}.${STORE_DOMAIN}/`;
}

export function storeHostFor(username: string): string {
  return `${username}.${STORE_DOMAIN}`;
}

type SellerData = NonNullable<Profile["seller_data"]>;

/**
 * `profiles.seller_data` is a JSONB column and Supabase REPLACES it on update
 * rather than merging. Steps 1 and 3 both write into it, so every write must
 * spread what is already there — writing `{ district }` alone would silently
 * erase the store name saved two screens earlier.
 */
export function mergeSellerData(
  current: Profile["seller_data"] | undefined,
  patch: Partial<SellerData>,
): SellerData {
  return { ...(current ?? {}), ...patch };
}

export interface OpenStoreSaveResult {
  success: boolean;
  /** User-facing message; already phrased for display. */
  error?: string;
}

/**
 * Persist one store-signup step. Each step saves on Continue — the mock's
 * "Saved as you go — finish any time" is a promise the flow has to keep, so a
 * user who kills the app resumes with everything they already typed.
 */
export async function saveOpenStoreStep(
  userId: string,
  patch: Record<string, unknown>,
): Promise<OpenStoreSaveResult> {
  const { error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", userId);

  if (error) {
    console.error("Failed to save open-store step:", error);
    return {
      success: false,
      error: "We couldn't save that. Check your connection and try again.",
    };
  }

  return { success: true };
}

/** Subset of the profile the resume logic reads. */
type ResumeProfile = Pick<
  Profile,
  | "seller_type"
  | "seller_onboarding_completed"
  | "bio"
  | "address"
  | "seller_data"
  | "store_confirmed_at"
> | null;

/** Bio, address and district — what step 3 collects. */
export function hasStorePresence(
  profile: Pick<Profile, "bio" | "address" | "seller_data">,
): boolean {
  return !!(profile.bio && profile.address && profile.seller_data?.district);
}

/**
 * Where a store account that isn't finished belongs, from the profile alone.
 *
 * Every step writes on Continue, so progress is readable straight off the
 * profile — no cursor column, nothing to keep in sync.
 *
 *   1. never answered "Do you run a store?" → confirm. Every store created
 *      before migration 050 lands here once: the legacy role picker let
 *      people choose "store" without being one.
 *   2. no bio / address / district → presence. Checked even after payout,
 *      because old accounts were marked sellable without them. A store that
 *      already has its payout is open, not signing up, so it gets the short
 *      "finish setting up" version (complete mode, ends on the dashboard)
 *      rather than the new-store wizard ending on "your store is live".
 *   3. no payout yet → payout.
 *
 * `null` means "nothing to do": no row, an account that belongs to the CLOSET
 * flow (which must never be routed in here), or a finished store. Step 5 is
 * optional by design, so a store that skipped it is finished, not stuck; the
 * banner and Settings › Verify store keep asking.
 */
export function resumeOpenStoreRoute(profile: ResumeProfile): string | null {
  if (!profile || profile.seller_type !== "store") return null;
  if (!profile.store_confirmed_at) return "/open-store/confirm";
  if (!hasStorePresence(profile)) {
    return openStoreRoute("/open-store/presence", profile.seller_onboarding_completed);
  }
  if (!profile.seller_onboarding_completed) return "/open-store/payout";
  return null;
}

/**
 * "Yes, I run a store" on the confirm screen. Only the answer is written —
 * whatever the store still owes is found by `resumeOpenStoreRoute`.
 */
export function confirmStoreAccount(userId: string): Promise<OpenStoreSaveResult> {
  return saveOpenStoreStep(userId, {
    store_confirmed_at: new Date().toISOString(),
  });
}

/**
 * "No, I sell my own clothes" — the account becomes a closet. Only the type
 * changes: listings, orders, followers, payout details and seller_data all
 * stay, and the closet layout takes over through useIsClosetLayout. Buyers can
 * see the listings straight away (profiles.listing_visible, migration 050).
 */
export function switchStoreToCloset(userId: string): Promise<OpenStoreSaveResult> {
  return saveOpenStoreStep(userId, {
    seller_type: "closet",
    store_confirmed_at: new Date().toISOString(),
  });
}

/**
 * Where an interrupted store signup picks up, checking BOTH places progress can
 * live. Use this at every entry point — app launch, sign-in, the intro CTA.
 *
 * Two sources, because steps 1–2 happen before the account exists:
 *   • a store draft with no verified account → the OTP screen (step 2)
 *   • a store profile row → whichever step it has not filled in yet
 *
 * The draft is checked second, and only when there is no profile at all: once
 * an account exists it is the truth, and a draft that outlived its clear would
 * otherwise drag the user back to the OTP screen on every session.
 */
export async function resolveOpenStoreResume(
  profile: ResumeProfile,
): Promise<string | null> {
  const fromProfile = resumeOpenStoreRoute(profile);
  if (fromProfile) return fromProfile;

  // Any existing profile ends it here. Steps 1-2 create their OWN account via
  // signUp(), so a signed-in user cannot be sitting mid-OTP: a store profile
  // that resolved to null is genuinely finished, and a closet profile never
  // belonged in this flow at all.
  //
  // This guard used to be `profile?.seller_type === "store"`, which shielded
  // store accounts only. The draft is cleared in exactly one place - on
  // successful verification - so a user who abandoned "Open a store" after
  // step 1 kept a live `awaitingVerification` draft forever, and every
  // subsequent launch and sign-in bounced them to the store OTP screen even
  // though they were already signed in to their own account.
  if (profile) return null;

  // No account yet. Only a draft flagged `awaitingVerification` means
  // signUp() actually ran and a code is sitting in their inbox — a draft that
  // is merely half-typed belongs on step 1, where the autosave will refill it.
  const draft = await getStoreSignupDraft();
  return draft?.awaitingVerification && draft.email
    ? "/open-store/verify"
    : null;
}

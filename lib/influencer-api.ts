import { isNetworkError } from "@/lib/fetch-with-retry";
import { supabase } from "@/lib/supabase";
import type { InfluencerApplication } from "@/lib/types/database";

/**
 * Influencer applications (migration 080). The app only reads its own row and
 * sends it through submit_influencer_application; the admin panel reviews.
 * Until 080 is applied the table and RPC don't exist: reading behaves as
 * "never applied" and sending says the programme isn't open yet.
 */

const COLUMNS =
  "id, user_id, instagram_url, tiktok_url, other_url, follower_count, niche, about, status, rejection_reason, submitted_at, reviewed_at";

const notMigrated = (error: { code?: string }) =>
  error.code === "PGRST202" || error.code === "PGRST205" || error.code === "42P01";

export interface InfluencerApplicationInput {
  instagramUrl: string;
  tiktokUrl: string;
  otherUrl: string;
  followerCount: number;
  niche: string;
  about: string;
}

/** Plain words for the RPC's error codes (see 080 and 088). */
const ERROR_TEXT: Record<string, string> = {
  not_signed_in: "Sign in to apply.",
  not_verified: "Only verified accounts can apply. Get verified first, then come back.",
  link_required: "Add at least one social media link.",
  invalid_follower_count: "Enter your follower count.",
  invalid_niche: "Pick what you post about.",
  about_too_long: "Keep the note under 500 characters.",
  already_influencer: "You're already a Thriftverse influencer.",
};

/** Your application, or null when you've never applied. Throws on a real failure. */
export async function fetchMyInfluencerApplication(userId: string): Promise<InfluencerApplication | null> {
  const { data, error } = await supabase
    .from("influencer_applications")
    .select(COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (notMigrated(error)) return null;
    if (isNetworkError(error)) throw new Error("You're offline. Check your connection and try again.");
    console.error("fetchMyInfluencerApplication failed:", error);
    throw new Error("Couldn't load your application. Try again.");
  }
  return (data as InfluencerApplication | null) ?? null;
}

/** Sends (or resends) the application; it goes back to pending for review. */
export async function submitInfluencerApplication(input: InfluencerApplicationInput): Promise<InfluencerApplication> {
  const { data, error } = await supabase.rpc("submit_influencer_application", {
    p_instagram_url: input.instagramUrl.trim() || null,
    p_tiktok_url: input.tiktokUrl.trim() || null,
    p_other_url: input.otherUrl.trim() || null,
    p_follower_count: input.followerCount,
    p_niche: input.niche.trim(),
    p_about: input.about.trim() || null,
  });

  if (error) {
    if (notMigrated(error)) throw new Error("Influencer applications aren't open yet. Try again soon.");
    if (isNetworkError(error)) throw new Error("You're offline. Check your connection and try again.");
    const known = ERROR_TEXT[error.message];
    if (known) throw new Error(known);
    console.error("submitInfluencerApplication failed:", error);
    throw new Error("Couldn't send your application. Try again.");
  }
  return data as InfluencerApplication;
}

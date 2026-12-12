import AsyncStorage from "@react-native-async-storage/async-storage";
import { Events, track } from "./events";

/**
 * Influencer referral attribution, as the tracking doc asks — and no more:
 * only the creator's user id, the campaign, and when the link was opened.
 *
 * A referral link is any link into the app carrying `ref=<creator user id>`
 * (optionally `utm_campaign=` or `campaign=`). Opening one fires
 * referral_link_clicked and remembers the creator for REFERRAL_WINDOW_MS; an
 * order placed inside that window fires referral_purchase. The newest link
 * wins. Influencer shares add the ref themselves (withReferral).
 */

const STORAGE_KEY = "@thriftverse/analytics/referral";
export const REFERRAL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type Referral = { creatorId: string; campaign: string | null; at: number };

// User ids are uuids; anything else in ref= is ignored rather than stored.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function queryParam(url: string, name: string): string | null {
  const query = url.split("#")[0].split("?")[1];
  if (!query) return null;
  for (const part of query.split("&")) {
    const [key, value = ""] = part.split("=");
    if (key === name) {
      try {
        return decodeURIComponent(value.replace(/\+/g, " ")) || null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** The referral in a link, or null when it has none (or a malformed one). */
export function parseReferral(url: string | null | undefined, now = Date.now()): Referral | null {
  if (!url) return null;
  const creatorId = queryParam(url, "ref");
  if (!creatorId || !UUID.test(creatorId)) return null;
  const campaign = queryParam(url, "utm_campaign") ?? queryParam(url, "campaign");
  return { creatorId: creatorId.toLowerCase(), campaign: campaign ? campaign.slice(0, 100) : null, at: now };
}

/** Called with every link the app opens: tracks and remembers a referral. */
export async function captureReferralFromUrl(url: string | null | undefined) {
  const referral = parseReferral(url);
  if (!referral) return;
  track(Events.REFERRAL_LINK_CLICKED, {
    creator_id: referral.creatorId,
    campaign: referral.campaign ?? undefined,
  });
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(referral));
  } catch {
    // Attribution is best-effort.
  }
}

/** The creator to credit for an order placed now, if a link is still in its window. */
export async function activeReferral(now = Date.now()): Promise<Referral | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const referral = JSON.parse(raw) as Referral;
    if (!referral?.creatorId || typeof referral.at !== "number") return null;
    if (now - referral.at > REFERRAL_WINDOW_MS) {
      await AsyncStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return referral;
  } catch {
    return null;
  }
}

/**
 * A share link with the influencer's referral on it, so opens and orders it
 * brings in are credited. Other users' links are returned unchanged.
 */
export function withReferral(url: string, creatorId: string | null | undefined): string {
  if (!creatorId) return url;
  const [base, hash] = url.split("#");
  const joined = `${base}${base.includes("?") ? "&" : "?"}ref=${encodeURIComponent(creatorId)}`;
  return hash === undefined ? joined : `${joined}#${hash}`;
}

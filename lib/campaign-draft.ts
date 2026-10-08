import AsyncStorage from "@react-native-async-storage/async-storage";
import type { CampaignEntryForm } from "@/lib/validations/campaign-entry";

/**
 * Campaign entry form drafts, so answers survive leaving the screen — most of
 * all the trip to eSewa for the ThriftCoin activity, where Android often
 * closes the app. One draft per campaign and account, and a separate one while
 * fixing a rejected entry (so a fix never starts from a stale first attempt).
 * Cleared once the entry or the fix is sent.
 */
const PREFIX = "@thriftverse:campaign_draft";
// Longer than any campaign runs; older drafts are dropped on read.
const DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type CampaignDraft = Partial<CampaignEntryForm>;

export const campaignDraftKey = (slug: string, userId: string, fixing: boolean) =>
  `${PREFIX}:${slug}:${userId}${fixing ? ":fix" : ""}`;

export async function getCampaignDraft(key: string): Promise<CampaignDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const { values, ts } = JSON.parse(raw) as { values?: CampaignDraft; ts?: number };
    if (!values || !ts || Date.now() - ts > DRAFT_TTL_MS) {
      await AsyncStorage.removeItem(key);
      return null;
    }
    return values;
  } catch (e) {
    console.warn("[campaignDraft] read failed:", e);
    return null;
  }
}

export async function saveCampaignDraft(key: string, values: CampaignDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify({ values, ts: Date.now() }));
  } catch (e) {
    console.warn("[campaignDraft] save failed:", e);
  }
}

export async function clearCampaignDraft(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (e) {
    console.warn("[campaignDraft] clear failed:", e);
  }
}

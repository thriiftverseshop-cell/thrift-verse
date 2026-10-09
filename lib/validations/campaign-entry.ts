import * as yup from "yup";
import { normalizeNepaliMobile, type Campaign, type CampaignActivity } from "@/lib/campaigns";

/**
 * Campaign entry form. Built per campaign, because the admin decides which
 * activities are on offer. (The WhatsApp channel isn't asked here — it's
 * offered after entering.) The server (submit_campaign_entry, migration 054)
 * re-checks all of it; this is so the entrant sees the problem on the field
 * instead of after submitting.
 *
 * Follows are a ticked box, not handles: winners are asked for their
 * usernames when they're contacted (migration 060). The ThriftCoin top-up is
 * not a field either: the server finds it, and the screen checks for it
 * before submitting.
 */

export interface CampaignEntryForm {
  fullName: string;
  /** The 10 digits beside the +977 prefix. */
  whatsapp: string;
  activity: CampaignActivity | "";
  reelUrl: string;
  confirmExplored: boolean;
  confirmFollowed: boolean;
  /** Tagged three friends on the campaign's social post. */
  confirmMentioned: boolean;
}

export const REEL_URL_PATTERN = /^https?:\/\/\S+\.\S+$/i;

export function campaignEntrySchema(campaign: Campaign) {
  return yup.object({
    fullName: yup
      .string()
      .trim()
      .min(2, "Enter your full name")
      .max(100, "Name must be under 100 characters")
      .required("Enter your full name"),
    whatsapp: yup
      .string()
      .trim()
      .required("Enter your WhatsApp number")
      .test("np-mobile", "Enter a valid Nepali mobile number (98XXXXXXXX)", (value) =>
        !!value && normalizeNepaliMobile(value) !== null,
      ),
    activity: yup
      .string()
      .oneOf(campaign.activities, "Pick one activity")
      .required("Pick one activity"),
    reelUrl: yup
      .string()
      .trim()
      .when("activity", {
        is: "reel",
        then: (s) =>
          s
            .required("Paste the link to your posted video")
            .max(500, "That link is too long")
            .matches(REEL_URL_PATTERN, "Paste the full link, starting with https://"),
        otherwise: (s) => s.optional(),
      }),
    confirmExplored: yup.boolean().oneOf([true], "Confirm you've explored the app"),
    confirmFollowed: yup.boolean().oneOf([true], "Confirm you've followed every channel"),
    confirmMentioned: yup.boolean().oneOf([true], "Mention 3 friends on the post to enter"),
  });
}

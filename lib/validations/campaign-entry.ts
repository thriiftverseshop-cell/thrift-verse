import * as yup from "yup";
import {
  normalizeNepaliMobile,
  platformSpec,
  toProfileUrl,
  type Campaign,
  type CampaignActivity,
  type CampaignPlatform,
} from "@/lib/campaigns";

/**
 * Campaign entry form. Built per campaign, because the admin decides which
 * channels must be followed (and whether there's a WhatsApp channel to join)
 * and which activities are on offer. The server
 * (submit_campaign_entry, migration 054) re-checks all of it; this is so the
 * entrant sees the problem on the field instead of after submitting.
 *
 * The ThriftCoin top-up is not a field: the server finds it, and the screen
 * checks for it before submitting.
 */

export interface CampaignEntryForm {
  fullName: string;
  /** The 10 digits beside the +977 prefix. */
  whatsapp: string;
  /** What the entrant typed per platform: a handle or a link. */
  links: Partial<Record<CampaignPlatform, string>>;
  /** Tapped Join on the WhatsApp channel (only asked when the campaign has one). */
  joinedChannel: boolean;
  activity: CampaignActivity | "";
  reelUrl: string;
  confirmExplored: boolean;
  confirmFollowed: boolean;
}

export const REEL_URL_PATTERN = /^https?:\/\/\S+\.\S+$/i;

export function campaignEntrySchema(campaign: Campaign) {
  const platforms = Object.keys(campaign.requiredPlatforms) as CampaignPlatform[];

  const links = Object.fromEntries(
    platforms.map((platform) => {
      const { label, fromHandle } = platformSpec(platform);
      return [
        platform,
        yup
          .string()
          .trim()
          .required(fromHandle ? `Add your ${label} handle or profile link` : `Paste your ${label} profile link`)
          .test(
            "is-platform-profile",
            fromHandle
              ? `That doesn't look like a ${label} handle or link`
              : `Paste the link to your ${label} profile`,
            (value) => !value || toProfileUrl(platform, value) !== null,
          ),
      ];
    }),
  );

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
    links: yup.object(links),
    joinedChannel: campaign.whatsappChannelUrl
      ? yup.boolean().oneOf([true], "Join our WhatsApp channel to enter")
      : yup.boolean(),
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
  });
}

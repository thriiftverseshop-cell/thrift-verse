import type { Campaign } from "@/lib/campaigns";

export interface CampaignHeroProps {
  /** A giveaway campaign, or any campaign event (073) shaped like one. */
  campaign: Pick<Campaign, "name" | "prizeHeadline" | "tagline" | "status" | "startsAt" | "endsAt">;
  /**
   * The two chips. Defaults to the giveaway's ("12 days left" · "Closes Oct
   * 21"); a campaign without a giveaway passes its own countdown.
   */
  labels?: { countdown: string; deadline: string };
}

import type { Campaign, CampaignEntry } from "@/lib/campaigns";

export interface CampaignHowItWorksProps {
  campaign: Campaign;
  /** The entrant's entry, so the steps can speak to their own activity. */
  entry: CampaignEntry;
}

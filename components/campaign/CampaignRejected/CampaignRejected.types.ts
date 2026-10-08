import type { Campaign, CampaignEntry } from "@/lib/campaigns";

export interface CampaignRejectedProps {
  campaign: Campaign;
  /** The entrant's entry, with status "rejected". */
  entry: CampaignEntry;
  /** Opens the form prefilled with their entry. */
  onResubmit: () => void;
}

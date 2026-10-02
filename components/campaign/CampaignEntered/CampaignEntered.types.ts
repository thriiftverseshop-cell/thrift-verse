import type { Campaign, CampaignEntry } from "@/lib/campaigns";

export interface CampaignEnteredProps {
  campaign: Campaign;
  entry: CampaignEntry;
  /** The entrant's app username, printed on the shared card. */
  username: string | null;
  onJoinChannel: () => void;
}

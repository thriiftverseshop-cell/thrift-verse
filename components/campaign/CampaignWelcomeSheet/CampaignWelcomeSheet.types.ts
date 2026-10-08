import type { Campaign, CampaignEntry } from "@/lib/campaigns";

export interface CampaignWelcomeSheetProps {
  visible: boolean;
  campaign: Campaign;
  /** The entry just made; the sheet only opens once there is one. */
  entry: CampaignEntry;
  onClose: () => void;
}

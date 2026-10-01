import type { CampaignActivity, CampaignTopup } from "@/lib/campaigns";
import type { ReactNode } from "react";

export interface ActivityPickerProps {
  /** What the campaign offers, in the admin's order. */
  activities: CampaignActivity[];
  selected: CampaignActivity | "";
  onSelect: (activity: CampaignActivity) => void;
  /** The entrant's qualifying top-up, if they have one. */
  topup: CampaignTopup | null;
  topupPending: boolean;
  onLoadCoins: () => void;
  /** The reel-link input, shown inside the reel card once it's picked. */
  reelField: ReactNode;
  error?: string;
}

import type { CampaignActivity, CampaignTopup } from "@/lib/campaigns";
import type { ReactNode } from "react";

export interface ActivityPickerProps {
  /** What the campaign offers, in the admin's order. */
  activities: CampaignActivity[];
  selected: CampaignActivity | "";
  onSelect: (activity: CampaignActivity) => void;
  /** The entrant's qualifying top-up, if they have one. */
  topup: CampaignTopup | null;
  /** The top-up is the one behind a rejected entry being fixed — already paid. */
  topupKept?: boolean;
  /** A top-up was started but isn't paid (cancelled, closed, unconfirmed). */
  topupUnpaid: boolean;
  onLoadCoins: () => void;
  /** Re-asks eSewa about the booking this app still holds; absent when none. */
  onCheckPayment?: () => void;
  /** The reel-link input, shown inside the reel card once it's picked. */
  reelField: ReactNode;
  error?: string;
}

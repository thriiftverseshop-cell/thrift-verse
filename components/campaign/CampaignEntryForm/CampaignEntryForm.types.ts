import type { Campaign, CampaignEntry, CampaignTopup } from "@/lib/campaigns";
import type { ReactNode } from "react";

/** What the form starts from — the entrant's own profile. */
export interface CampaignEntryPrefill {
  name: string;
  /** profiles.phone_number: signup asks for it as the WhatsApp number. */
  phone: string;
  username: string;
  avatarUri: string | null;
}

export interface CampaignEntryFormProps {
  campaign: Campaign;
  prefill: CampaignEntryPrefill;
  topup: CampaignTopup | null;
  /** A top-up was started but isn't paid. */
  topupUnpaid: boolean;
  /** Which banner brought them here, recorded on the entry. */
  source: string | null;
  /** Drawn above the form inside the scroll — the hero. */
  header: ReactNode;
  /** Drawn below the form inside the scroll — the campaign's products (073). */
  footer?: ReactNode;
  refreshing: boolean;
  onRefresh: () => void;
  onLoadCoins: () => void;
  /** Re-checks an eSewa top-up this app started but never confirmed. */
  onCheckPayment?: () => void;
  onEntered: (entry: CampaignEntry) => void;
  /**
   * A rejected entry being fixed: the form starts from its answers, keeps its
   * top-up and resubmits it instead of entering anew.
   */
  fixing?: CampaignEntry | null;
  /** Where answers are saved as you go (lib/campaign-draft); null keeps nothing. */
  draftKey?: string | null;
}

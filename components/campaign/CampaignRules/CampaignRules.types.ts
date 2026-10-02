import type { Campaign } from "@/lib/campaigns";

export interface CampaignRulesProps {
  campaign: Campaign;
  /** Start open — the entered and closed states have room for it. */
  defaultOpen?: boolean;
}

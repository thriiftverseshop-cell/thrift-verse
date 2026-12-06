import type { CampaignPage, CategoryNames } from "@/lib/campaign-page";

export interface CampaignEventHeaderProps {
  page: CampaignPage;
  /** Category and sub-category names, for "20% off Jackets & Shoes". */
  names: CategoryNames;
}

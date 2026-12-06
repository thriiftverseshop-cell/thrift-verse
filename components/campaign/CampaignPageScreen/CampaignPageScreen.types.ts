export interface CampaignPageScreenProps {
  slug: string;
  /** Which poster opened the page (`?src=`), recorded on a giveaway entry. */
  source: string | null;
  onBack: () => void;
}

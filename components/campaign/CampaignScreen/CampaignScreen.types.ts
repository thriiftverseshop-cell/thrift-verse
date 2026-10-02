export interface CampaignScreenProps {
  slug: string;
  /** Which banner opened the screen (`home_hero:<ad id>`), recorded on the entry. */
  source: string | null;
  onBack: () => void;
}

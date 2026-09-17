export interface SellerSummaryCardProps {
  name: string;
  avatarUri?: string | null;
  verified: boolean;
  /** "@rimathrift · 96 listings". */
  meta?: string;
  onViewStore: () => void;
}

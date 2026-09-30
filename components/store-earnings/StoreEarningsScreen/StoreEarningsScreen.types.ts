export interface StoreEarningsScreenProps {
  /**
   * Set when Earnings opens full-screen (Seller view with the Reels tab, where
   * Earnings left the bar): a back button replaces the tab header, and there's
   * no floating bar to clear.
   */
  onBack?: () => void;
}

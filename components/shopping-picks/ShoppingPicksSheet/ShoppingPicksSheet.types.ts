export interface ShoppingPicksSheetProps {
  /**
   * The once-after-sign-in ask. Closing it without saving counts as a skip,
   * so it isn't asked again.
   */
  first: boolean;
  onClose: () => void;
}

export interface ListingPostedModalProps {
  /** The listing just created; null closes the modal. */
  listing: { id: string; title: string; price: number; cover_image: string; live: boolean } | null;
  /** "View listing" — opens the product page. */
  onView: () => void;
  /** "List another" — clears the form and stays here. */
  onListAnother: () => void;
}

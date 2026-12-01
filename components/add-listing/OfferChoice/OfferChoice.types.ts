export interface OfferChoiceProps {
  /** true = Open to offers, false = Fixed price. */
  value: boolean;
  onChange: (acceptsOffers: boolean) => void;
  /** The price field as it stands — sets the lowest offer in the helper line. */
  price?: number | string | null;
}

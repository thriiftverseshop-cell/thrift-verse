import type { AppliedCheckoutOffer } from "@/lib/database-helpers";

export interface OfferCodeTicketProps {
  /** The code in effect; null shows the entry field. */
  applied: AppliedCheckoutOffer | null;
  input: string;
  onInputChange: (value: string) => void;
  onApply: () => void;
  onRemove: () => void;
  loading: boolean;
  error: string | null;
  /** A plain note under the field — e.g. a code that saves less than the Thriftverse offer, so the offer was kept. */
  notice?: string | null;
}

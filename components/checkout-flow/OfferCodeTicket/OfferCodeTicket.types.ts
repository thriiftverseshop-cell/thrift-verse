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
}

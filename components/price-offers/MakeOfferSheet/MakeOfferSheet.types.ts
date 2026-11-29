export interface MakeOfferSheetProps {
  visible: boolean;
  onClose: () => void;
  /** "Make an offer" · "Counter offer". */
  title: string;
  /** The price limits are worked out from this: 50% of it up to just below it. */
  listPrice: number;
  /** Button text, e.g. "Send offer"; the amount is added once it's valid. */
  submitLabel: string;
  /** Small print above the button (who replies next, and how long they have). */
  note?: string;
  /**
   * Sends the amount. Throw an Error with a friendly message to keep the sheet
   * open and show it; whatever it resolves to is handed to `onDone`.
   */
  onSubmit: (amount: number) => Promise<string | void>;
  /** After a successful send, once the sheet has closed. */
  onDone?: (result: string | void) => void;
}

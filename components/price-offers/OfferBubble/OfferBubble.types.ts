export interface OfferBubbleProps {
  /** "Offered Rs 900", "Declined", or a system line ("Offer expired"). */
  text: string;
  /** "mine" sits right in ink, "theirs" left on canvas, "system" centred and small. */
  side: "mine" | "theirs" | "system";
  /** "2:15 PM", "Nov 23, 2:15 PM". */
  time?: string;
}

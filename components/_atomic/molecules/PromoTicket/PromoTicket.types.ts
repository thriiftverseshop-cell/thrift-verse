import type React from "react";

export interface PromoTicketProps {
  /** Amber pill at the top ("FREE DELIVERY WEEK"). Rendered uppercase. */
  label: string;
  /** Small muted word before the headline ("YOU HAVE"). */
  eyebrow?: string;
  /** White part of the headline. */
  headline: string;
  /** Amber part of the headline, right after `headline`. */
  highlight?: string;
  /** White CTA pill ("Shop now →"). */
  ctaLabel: string;
  /** Muted note beside the CTA ("on Rs 2,000+"). */
  caption?: string;
  /** Illustration on the right — usually a PromoArt. */
  art?: React.ReactNode;
  onPress: () => void;
}

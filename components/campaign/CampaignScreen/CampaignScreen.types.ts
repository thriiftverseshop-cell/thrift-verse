import type { ReactNode } from "react";

export interface CampaignScreenProps {
  slug: string;
  /** Which banner opened the screen (`home_hero:<ad id>`), recorded on the entry. */
  source: string | null;
  onBack: () => void;
  /**
   * The campaign event's top (073: poster, summary, countdown, mechanics),
   * drawn above every state in place of the ticket hero. Leave out for the
   * ticket hero alone, as before.
   */
  header?: ReactNode;
  /** Drawn at the end of every state's scroll — the "Products on offer" grid. */
  footer?: ReactNode;
}

import type { RequestSource } from "@/lib/buyer-requests";

export interface RequestTabLinkProps {
  /** Where it sits — saved with the request. */
  source: RequestSource;
  /** What they searched for; starts the form's "What are you looking for?". */
  query?: string | null;
}

import type { RequestSource } from "@/lib/buyer-requests";

export interface RequestEmptyStateProps {
  /** Where it sits — saved with the request. */
  source: RequestSource;
  /** e.g. `No finds for "red saree"`. */
  title: string;
  /** One line on what to try; the request offer follows it. */
  description: string;
  /** What they searched for; starts the form's "What are you looking for?". */
  query?: string | null;
  /** Preselects the form's category. */
  category?: string | null;
}

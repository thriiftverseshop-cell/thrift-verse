import type { RequestSource } from "@/lib/buyer-requests";

export interface BuyerRequestFormProps {
  /** What they searched for: starts "What are you looking for?" and is saved with the request. */
  query?: string;
  /** Preselects a category when it's one of the active ones. */
  category?: string;
  /** Where the form was opened from. */
  source?: RequestSource | null;
}

import type { ListingStatus } from "@/lib/listing-status";

export interface ProductGridCardProps {
  title: string;
  price: number;
  imageUri?: string;
  /** Raw `products.condition`; shown as a chip over the photo. */
  condition?: string | null;
  /** Listing state chip (ACTIVE, SOLD…) — replaces the condition chip. SOLD also washes the photo out. */
  status?: ListingStatus;
  /** Seller's store username, shown as "@handle". */
  sellerHandle?: string | null;
  /** Line under the price — replaces "@handle" ("Listed 3 days ago", "Gone — see similar →"). */
  meta?: string;
  /** Whether the heart is filled. */
  saved?: boolean;
  /** Shows the heart; leave out for cards that can't be saved (your own listings). */
  onToggleSave?: () => void;
  /** Column width in px — the photo keeps a 4:5 ratio inside it. */
  width: number;
  onPress: () => void;
}

import type { ListingStatus } from "@/lib/listing-status";
import type { OfferProduct } from "@/lib/platform-offers";
import type { ProductDiscount } from "@/lib/product-discount";

export interface ProductGridCardProps {
  title: string;
  price: number;
  /** Seller's original price vs `price` — adds a "-55%" pill on the photo and the struck-through "was" price. */
  discount?: ProductDiscount | null;
  /**
   * The product row (price, category_id, subcategory_id, price_changed_at).
   * When a live Thriftverse offer covers it, the card shows the offer price,
   * the list price struck and "15% off" — instead of the seller's deal.
   */
  offerProduct?: OfferProduct | null;
  imageUri?: string;
  /** Raw `products.condition`; shown as a chip over the photo. */
  condition?: string | null;
  /** Listing state chip (ACTIVE, SOLD…) — replaces the condition chip. SOLD also washes the photo out. */
  status?: ListingStatus;
  /** Brand name (075), one small line above the title. Leave out when there's none. */
  brand?: string | null;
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

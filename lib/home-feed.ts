import { getAllAvailableProducts } from "@/lib/api-helpers";
import { getOrdersByBuyer } from "@/lib/database-helpers";
import { type ClothingSize, rankBySize } from "@/lib/size-preference";
import { getProductImageUrl } from "@/lib/storage-helpers";
import type { ProductWithStore } from "@/lib/types/database";
import type { Reel } from "@/lib/types/reels";

/**
 * Data for the buyer Home (components/buyer-home). Pure functions and plain
 * requests only — no React — so the hook stays small and this stays testable.
 */

// One newest-first page feeds every section; a little extra covers the
// viewer's own listings, which are filtered out.
const FETCH_COUNT = 30;

export const HOME_SECTION_SIZES = {
  freshDrops: 8,
  pickedForYou: 4,
  trendingNearYou: 8,
  reels: 6,
} as const;

export interface HomeSections {
  freshDrops: ProductWithStore[];
  /** Buyer's size first (when they picked one). */
  pickedForYou: ProductWithStore[];
  /** No location/popularity data yet: listings further down the newest list. */
  trendingNearYou: ProductWithStore[];
}

/** A reel as Home's "From Reels" rail shows it. */
export interface HomeReel {
  id: string;
  thumbnailUri: string;
  /** Price of the tagged item, when the reel sells one. */
  price?: number;
  /** The tagged listing — tapping opens it. */
  productId?: string;
}

/** Newest available listings, minus the viewer's own. null when the request fails. */
export async function fetchHomeProducts(viewerId?: string): Promise<ProductWithStore[] | null> {
  try {
    const result = await getAllAvailableProducts(FETCH_COUNT, 0);
    return viewerId ? result.data.filter((p) => p.store_id !== viewerId) : result.data;
  } catch (error) {
    console.error("Error loading home products:", error);
    return null;
  }
}

/** The list starting at `start`, wrapping around — so a short list still fills every section. */
function rotateFrom<T>(list: T[], start: number): T[] {
  if (start <= 0 || start >= list.length) return list;
  return [...list.slice(start), ...list.slice(0, start)];
}

/**
 * Builds the Home sections from one newest-first list. Sections share the
 * list rather than taking separate slices, so each one shows as soon as there
 * is anything listed; with a bigger catalogue they start at different points
 * and show different items.
 */
export function buildHomeSections(products: ProductWithStore[], size: ClothingSize | null): HomeSections {
  const { freshDrops, pickedForYou, trendingNearYou } = HOME_SECTION_SIZES;
  return {
    freshDrops: products.slice(0, freshDrops),
    pickedForYou: rankBySize(rotateFrom(products, freshDrops), size).slice(0, pickedForYou),
    trendingNearYou: rotateFrom(products, freshDrops + pickedForYou).slice(0, trendingNearYou),
  };
}

/**
 * Real reels for the "From Reels" rail (Flow 04, Phase 5). The rail hides
 * itself when this comes back empty — an empty shelf on the buyer's front page
 * would make a stocked marketplace look bare.
 */
export function toHomeReels(reels: Reel[]): HomeReel[] {
  return reels.slice(0, HOME_SECTION_SIZES.reels).map((reel) => ({
    id: reel.id,
    thumbnailUri: reel.thumbnailUrl,
    price: reel.products[0]?.price,
    productId: reel.products[0]?.id,
  }));
}

export function productImageUri(product: Pick<ProductWithStore, "cover_image">): string | undefined {
  return product.cover_image ? getProductImageUrl(product.cover_image) : undefined;
}

/** Paid/processing and not yet delivered, going by order status or courier status. */
export function isOrderInTransit(order: {
  status?: string | null;
  ncm_delivery_status?: string | null;
}): boolean {
  if (order.status === "processing") return true;
  if (!order.ncm_delivery_status || order.ncm_delivery_status === "Delivered") return false;
  return !["cancelled", "refunded", "completed"].includes(order.status ?? "");
}

/** Whether the buyer has an order on its way — drives the dot on Home's bag button. */
export async function fetchHasOrderInTransit(buyerEmail?: string): Promise<boolean> {
  if (!buyerEmail) return false;
  const result = await getOrdersByBuyer(buyerEmail);
  return (result.data ?? []).some(isOrderInTransit);
}

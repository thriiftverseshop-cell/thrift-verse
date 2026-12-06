import { getAllAvailableProducts } from "@/lib/api-helpers";
import { getOrdersByBuyer } from "@/lib/database-helpers";
import { DEFAULT_FILTERS } from "@/lib/explore-filters";
import { searchProducts } from "@/lib/explore-search";
import { hasPicks, rankForPicks, type ShoppingPicks } from "@/lib/shopping-preferences";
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
/** Picked for you's own request: a few more than the grid shows, to cover the viewer's listings. */
const FETCH_PICKED = 12;

export const HOME_SECTION_SIZES = {
  freshDrops: 8,
  pickedForYou: 4,
  trendingNearYou: 8,
  reels: 6,
} as const;

export interface HomeSections {
  freshDrops: ProductWithStore[];
  /** Their categories in their size first, then the rest of their categories, then anything (when they have picks). */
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

/**
 * Listings matching the buyer's picks, newest first, minus their own — the
 * same filter as "See all" in Explore, so Home's four are a preview of it.
 * null when the request fails.
 */
export async function fetchPickedProducts(picks: ShoppingPicks, viewerId?: string): Promise<ProductWithStore[] | null> {
  const page = await searchProducts({ query: "", category: null, filters: DEFAULT_FILTERS, picks }, 0, FETCH_PICKED);
  if (!page) return null;
  return viewerId ? page.data.filter((p) => p.store_id !== viewerId) : page.data;
}

function uniqueById(list: ProductWithStore[]): ProductWithStore[] {
  const seen = new Set<string>();
  return list.filter((product) => !seen.has(product.id) && seen.add(product.id));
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
export function buildHomeSections(
  products: ProductWithStore[],
  picks: ShoppingPicks,
  pickedMatches: ProductWithStore[] = [],
): HomeSections {
  const { freshDrops, pickedForYou, trendingNearYou } = HOME_SECTION_SIZES;
  const rotated = rotateFrom(products, freshDrops);
  // Matches lead; the newest list tops the grid up when there are too few.
  const picked = hasPicks(picks) ? rankForPicks(uniqueById([...pickedMatches, ...rotated]), picks) : rotated;
  return {
    freshDrops: products.slice(0, freshDrops),
    pickedForYou: picked.slice(0, pickedForYou),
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

/** How many of the buyer's orders are on their way — the number on Home's bag button. */
export async function fetchOrdersInTransitCount(buyerEmail?: string): Promise<number> {
  if (!buyerEmail) return 0;
  const result = await getOrdersByBuyer(buyerEmail);
  return (result.data ?? []).filter(isOrderInTransit).length;
}

/** Whether the buyer has an order on its way — drives the dot on the closet profile's bag button. */
export async function fetchHasOrderInTransit(buyerEmail?: string): Promise<boolean> {
  return (await fetchOrdersInTransitCount(buyerEmail)) > 0;
}

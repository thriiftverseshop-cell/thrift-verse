import type { SegmentedTab } from "@/components/_atomic/molecules";
import { listingMeta, listingStatus } from "@/lib/listing-status";
import type { Product } from "@/lib/types/database";

/** The two halves of My Shop: what the store stocks, and what it posts. */
export type ShopSegment = "products" | "reels";

/** Which products the list shows. "all" is the default — the whole shelf. */
export type ShopStatus = "all" | "active" | "out_of_stock" | "in_review";

export function shopSegments(
  productCount: number,
  reelCount: number,
  reelsEnabled: boolean,
): SegmentedTab<ShopSegment>[] {
  const products: SegmentedTab<ShopSegment> = {
    value: "products",
    label: "Products",
    count: productCount,
    icon: "tag",
  };
  if (!reelsEnabled) return [products];
  return [products, { value: "reels", label: "Reels", count: reelCount, icon: "video" }];
}

type StatusFields = Pick<Product, "status" | "verification_status" | "availability_count" | "created_at" | "updated_at">;

/**
 * Which status chip a product sits under. Rejected and draft items have no
 * chip of their own — they are not on sale and not awaiting a decision, so
 * they show only under "All", where the row's own badge explains them.
 */
export function shopStatusOf(product: StatusFields): Exclude<ShopStatus, "all"> | null {
  const status = listingStatus(product);
  if (status === "review") return "in_review";
  if (status === "sold") return "out_of_stock";
  if (status === "active") return "active";
  return null;
}

export interface ShopStatusCounts {
  all: number;
  active: number;
  out_of_stock: number;
  in_review: number;
}

export function shopStatusCounts(products: StatusFields[]): ShopStatusCounts {
  const counts: ShopStatusCounts = { all: products.length, active: 0, out_of_stock: 0, in_review: 0 };
  for (const product of products) {
    const status = shopStatusOf(product);
    if (status) counts[status] += 1;
  }
  return counts;
}

/** Chips in the order a seller works through them, each with its count. */
export function shopStatusChips(counts: ShopStatusCounts): { value: ShopStatus; label: string; count: number }[] {
  return [
    { value: "all", label: "All", count: counts.all },
    { value: "active", label: "Active", count: counts.active },
    { value: "out_of_stock", label: "Out of stock", count: counts.out_of_stock },
    { value: "in_review", label: "In review", count: counts.in_review },
  ];
}

/**
 * The list under the chosen chip and search box. Search matches the title, so
 * a seller with 200 items can find one by name; it ignores case and
 * surrounding spaces.
 */
export function shopProducts<T extends StatusFields & Pick<Product, "title">>(
  products: T[],
  status: ShopStatus,
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  return products.filter((product) => {
    if (status !== "all" && shopStatusOf(product) !== status) return false;
    if (!needle) return true;
    return product.title.toLowerCase().includes(needle);
  });
}

/** What an empty list should say — a store with no products at all reads differently from a filter that found none. */
export function shopEmptyCopy(
  status: ShopStatus,
  query: string,
  hasAnyProduct: boolean,
): { title: string; description: string } {
  if (query.trim()) {
    return { title: "No match", description: `Nothing in your shop matches “${query.trim()}”.` };
  }
  if (!hasAnyProduct) {
    return { title: "No products yet", description: "Add one with the + below and it shows up here and on your store." };
  }
  const byStatus: Record<Exclude<ShopStatus, "all">, string> = {
    active: "Nothing is on sale right now. Restock an item and it moves here.",
    out_of_stock: "Nothing has sold out. Items move here when they run out.",
    in_review: "Nothing is waiting on us — every product has had its decision.",
  };
  return { title: "Nothing here", description: status === "all" ? "" : byStatus[status] };
}

/**
 * The line under a product's title in My Shop. A store sells in quantity, so a
 * live item says how many are left ("3 in stock"); a sold-out one says so; and
 * review or rejection read as they do on a closet card.
 */
export function storeListingMeta(product: StatusFields): string {
  const status = listingStatus(product);
  if (status === "sold") return "Out of stock";
  if (status !== "active") return listingMeta(product);

  const count = Number(product.availability_count);
  return Number.isFinite(count) && count > 0 ? `${count} in stock` : listingMeta(product);
}

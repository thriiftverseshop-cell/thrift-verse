import { supabase } from "@/lib/supabase";
import type { Product, ProductWithStore } from "@/lib/types/database";

/**
 * Buyers only see listings from sellers with `profiles.listing_visible`
 * (migration 050): every closet, and stores once verified. Add this embed to a
 * products select and pass the query through `onlyVisibleSellers`; the inner
 * join drops hidden sellers' rows in the database, so page counts stay right.
 */
export const VISIBLE_SELLER_EMBED = "seller_gate:profiles!store_id!inner(listing_visible)";

export function onlyVisibleSellers<Q>(query: Q): Q {
  // The column is on the embed, which the builder's column types can't see.
  return (query as any).eq("seller_gate.listing_visible", true);
}

/** The seller_gate embed is a filter, not data — keep it off the objects the app holds. */
export function withoutSellerGate<T extends object>(row: T): T {
  const { seller_gate: _gate, ...rest } = row as T & { seller_gate?: unknown };
  return rest as T;
}

/**
 * Adds each listing's store (name, @handle, avatar) with one profiles lookup.
 * A store that can't be read comes back as null. No React here.
 */
export async function attachStores(products: Product[]): Promise<ProductWithStore[]> {
  const storeIds = [...new Set(products.map((p) => p.store_id))];
  if (storeIds.length === 0) return [];

  const { data: stores } = await supabase
    .from("profiles")
    .select("id, name, store_username, currency, profile_image")
    .in("id", storeIds);
  const storeById = new Map((stores ?? []).map((s: { id: string }) => [s.id, s]));

  return products.map((p) => ({
    ...withoutSellerGate(p),
    store: (storeById.get(p.store_id) as ProductWithStore["store"]) ?? null,
  }));
}

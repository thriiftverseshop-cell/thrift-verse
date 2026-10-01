/**
 * Buyers only see listings from sellers with `profiles.listing_visible`
 * (migration 050): every closet, and stores once an admin verifies them.
 * Mirrors the app's lib/product-stores.ts so web and app list the same items.
 */

/** Add to a products select, then pass the query through `onlyVisibleSellers`. */
export const VISIBLE_SELLER_EMBED = 'seller_gate:profiles!store_id!inner(listing_visible)'

/**
 * Keeps only rows whose seller is visible. The inner join drops the rest in
 * the database, so page counts stay right.
 */
export function onlyVisibleSellers<Q>(query: Q): Q {
  // The column is on the embed, which the builder's column types can't see.
  return (query as unknown as { eq: (column: string, value: boolean) => Q }).eq(
    'seller_gate.listing_visible',
    true
  )
}

/** The seller_gate embed is a filter, not data - keep it off the objects we render. */
export function withoutSellerGate<T extends object>(row: T): T {
  const rest = { ...row } as T & { seller_gate?: unknown }
  delete rest.seller_gate
  return rest
}

/** For a profile row already in hand. A row without the column reads as visible. */
export function isSellerVisible(
  profile: { listing_visible?: boolean | null } | null | undefined
): boolean {
  return profile?.listing_visible !== false
}

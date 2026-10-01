import { supabase } from "@/lib/supabase";
import type { Product } from "@/lib/types/database";

/**
 * The listings a seller can tag in a reel, filtered on the server so a store
 * with thousands of items can page and search them. Same rule as isTaggable
 * (lib/listing-status): still for sale and not rejected — a pending listing
 * may be tagged, its reel waits for approval with it. No React here.
 */

/** Escapes `\`, `%` and `_` so a search matches what was typed, not everything. */
export function likePattern(query: string): string {
  return `%${query.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

function taggableQuery(userId: string, select: string, head = false) {
  return (
    supabase
      .from("products")
      .select(select, { count: "exact", head })
      .eq("store_id", userId)
      .eq("is_active", true)
      .neq("status", "out_of_stock")
      // verification_status can be NULL on older rows; a bare neq would drop them.
      .or("verification_status.is.null,verification_status.neq.rejected")
  );
}

/** One page of taggable listings, newest first, optionally matching `query`. null on failure. */
export async function fetchTaggableListings(options: {
  userId: string;
  query?: string;
  offset?: number;
  limit: number;
}): Promise<{ items: Product[]; hasMore: boolean } | null> {
  const { userId, query = "", offset = 0, limit } = options;
  let request = taggableQuery(userId, "*");
  if (query.trim()) request = request.ilike("title", likePattern(query));
  const { data, error, count } = await request
    .order("created_at", { ascending: false })
    .order("id")
    .range(offset, offset + limit - 1);
  if (error) {
    console.error("Couldn't load listings to tag:", error);
    return null;
  }
  const items = (data ?? []) as unknown as Product[];
  return { items, hasMore: count !== null ? offset + items.length < count : items.length === limit };
}

/** How many listings the seller could tag right now. null on failure. */
export async function countTaggableListings(userId: string): Promise<number | null> {
  const { count, error } = await taggableQuery(userId, "id", true);
  if (error) {
    console.error("Couldn't count listings to tag:", error);
    return null;
  }
  return count ?? 0;
}

/** The seller's own listings by id, whatever their state — a reel's current tags. */
export async function fetchListingsByIds(ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("products").select("*").in("id", ids);
  if (error) {
    console.error("Couldn't load tagged listings:", error);
    return [];
  }
  const byId = new Map(((data ?? []) as Product[]).map((product) => [product.id, product]));
  return ids.map((id) => byId.get(id)).filter((product): product is Product => Boolean(product));
}

/** The tagged items first (in tag order), then the rest — so a tag never scrolls out of reach. */
export function withTaggedFirst(tagged: Product[], listings: Product[]): Product[] {
  const taggedIds = new Set(tagged.map((product) => product.id));
  return [...tagged, ...listings.filter((product) => !taggedIds.has(product.id))];
}

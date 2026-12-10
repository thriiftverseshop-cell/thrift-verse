import { departmentMatches } from "@/lib/departments";
import { CONDITION_FILTERS, type ExploreFilters } from "@/lib/explore-filters";
import { attachStores, onlyVisibleSellers, VISIBLE_SELLER_EMBED } from "@/lib/product-stores";
import { picksFilter, type ShoppingPicks } from "@/lib/shopping-preferences";
import { supabase } from "@/lib/supabase";
import type { Profile, ProductWithStore } from "@/lib/types/database";

/**
 * Server-side Explore search: text, category, size, condition, price, district
 * and sort all run in Supabase, so they cover every listing — not just the
 * pages already on the phone. No React here.
 */

export interface ProductSearch {
  query: string;
  category: string | null;
  /** A sub-category of `category` (071), or null for the whole category. */
  subcategoryId?: string | null;
  /** One brand (075), or null for every brand. */
  brandId?: string | null;
  filters: ExploreFilters;
  /** The buyer's picks, from Home's "Picked for you › See all". */
  picks?: ShoppingPicks | null;
}

export type ExploreStore = Pick<
  Profile,
  "id" | "name" | "store_username" | "profile_image" | "seller_type" | "seller_data" | "is_verified" | "bio"
>;

export interface Page<T> {
  data: T[];
  count: number;
}

const STORE_FIELDS = "id, name, store_username, profile_image, seller_type, seller_data, is_verified, bio";

/** Strips characters that would break a PostgREST or(...) / ilike filter. */
function likeTerm(query: string): string {
  return query.replace(/[%_,()\\*]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Whether products have brand_name (075) for text search to look in. Unknown
 * until a search finds out: a 42703 "no such column" answer means 075 isn't
 * applied, and every later search leaves brand_name out.
 */
let brandNameColumn: boolean | null = null;

/** Forget what the last search learned about brand_name — for tests. */
export function resetBrandSearchForTests() {
  brandNameColumn = null;
}

/** The text-search half of the filter: title, description, category and (075) brand. */
export function textFilter(term: string, withBrand: boolean): string | null {
  if (!term) return null;
  const columns = ["title", "description", "category", ...(withBrand ? ["brand_name"] : [])];
  return columns.map((column) => `${column}.ilike.%${term}%`).join(",");
}

/**
 * Runs a products query, retrying once without brand_name if the column
 * isn't there yet. Only a text search names the column, so only it can fail so.
 */
interface QueryResult {
  data?: any;
  count?: number | null;
  error: { code?: string; message?: string } | null;
}

async function withBrandFallback(
  search: ProductSearch,
  run: (withBrand: boolean) => PromiseLike<QueryResult>,
): Promise<QueryResult> {
  const tryBrand = brandNameColumn !== false && !!likeTerm(search.query);
  const result = await run(tryBrand);
  if (!tryBrand) return result;
  if (result.error?.code === "42703") {
    brandNameColumn = false;
    return run(false);
  }
  if (!result.error) brandNameColumn = true;
  return result;
}

/** Store ids in a district, or null when there's no district filter. */
async function storeIdsInDistrict(district: string | null): Promise<string[] | null> {
  if (!district) return null;
  const { data, error } = await supabase.from("profiles").select("id").eq("seller_data->>district", district);
  if (error) throw error;
  return (data ?? []).map((row: { id: string }) => row.id);
}

/**
 * The filtered listings query, not yet run. Deliberately synchronous: a
 * Supabase builder is thenable, so returning it from an async function runs
 * it on the spot and hands back { data, error } instead of the builder.
 */
function buildProductQuery(
  search: ProductSearch,
  storeIds: string[] | null,
  select: string,
  head: boolean,
  withBrand: boolean,
) {
  const { query, category, subcategoryId, brandId, filters, picks } = search;

  let q: any = supabase
    .from("products")
    .select(`${select}, ${VISIBLE_SELLER_EMBED}`, { count: "exact", head })
    .eq("is_active", true)
    .eq("verification_status", "verified")
    .eq("status", "available")
    // status can lag behind stock — a sold-out listing may still say "available".
    .gt("availability_count", 0);
  q = onlyVisibleSellers(q);

  const term = likeTerm(query);
  const text = textFilter(term, withBrand);
  const picked = picks ? picksFilter(picks) : null;
  // One `or` param holding both — text AND picks — rather than two `or` params.
  if (text && picked) q = q.or(`and(or(${text}),or(${picked}))`);
  else if (text || picked) q = q.or((text ?? picked) as string);
  if (category) q = q.eq("category", category);
  if (subcategoryId) q = q.eq("subcategory_id", subcategoryId);
  if (brandId) q = q.eq("brand_id", brandId);
  if (storeIds) q = q.in("store_id", storeIds.length ? storeIds : ["00000000-0000-0000-0000-000000000000"]);
  // Women / Men take unisex pieces too (081). Only sent while a department is
  // picked, and the picker only shows once 081 is applied.
  if (filters.department) q = q.in("department", departmentMatches(filters.department));
  if (filters.minPrice !== null) q = q.gte("price", filters.minPrice);
  if (filters.maxPrice !== null) q = q.lte("price", filters.maxPrice);
  if (filters.conditions.length) {
    const raw = CONDITION_FILTERS.filter((c) => filters.conditions.includes(c.value)).flatMap((c) => c.matches);
    q = q.in("condition", raw);
  }
  if (filters.sizes.length) {
    // Size is seller-typed text ("M", "Size M, 28in"): whole-word, case-insensitive.
    q = q.filter("details->>size", "imatch", `(^|[^a-z])(${filters.sizes.join("|")})([^a-z]|$)`);
  }
  return q;
}

/** One page of matching listings with their stores, plus the total count. null on failure. */
export async function searchProducts(search: ProductSearch, offset: number, limit: number): Promise<Page<ProductWithStore> | null> {
  try {
    const districtStoreIds = await storeIdsInDistrict(search.filters.district);
    const { sort } = search.filters;
    const { data, error, count } = await withBrandFallback(search, (withBrand) => {
      let q = buildProductQuery(search, districtStoreIds, "*", false, withBrand);
      q = sort === "newest" ? q.order("created_at", { ascending: false }) : q.order("price", { ascending: sort === "price-asc" });
      // Tied prices come back in any order per request; id pins it so pages don't overlap or skip.
      return q.order("id").range(offset, offset + limit - 1);
    });
    if (error) throw error;
    return { data: await attachStores(data ?? []), count: count ?? 0 };
  } catch (error) {
    console.error("Explore product search failed:", error);
    return null;
  }
}

/** How many listings match — the live "Show N finds" in the Filters sheet. */
export async function countProducts(search: ProductSearch): Promise<number | null> {
  try {
    const districtStoreIds = await storeIdsInDistrict(search.filters.district);
    const { count, error } = await withBrandFallback(search, (withBrand) =>
      buildProductQuery(search, districtStoreIds, "id", true, withBrand),
    );
    if (error) throw error;
    return count ?? 0;
  } catch (error) {
    console.error("Explore product count failed:", error);
    return null;
  }
}

/** Verified stores and closets whose name, @handle or bio matches. null on failure. */
export async function searchStores(query: string, offset: number, limit: number, excludeId?: string): Promise<Page<ExploreStore> | null> {
  try {
    let q: any = supabase
      .from("profiles")
      .select(STORE_FIELDS, { count: "exact" })
      .eq("role", "USER")
      .eq("is_verified", true);
    const term = likeTerm(query);
    if (term) q = q.or(`name.ilike.%${term}%,store_username.ilike.%${term}%,bio.ilike.%${term}%`);
    if (excludeId) q = q.neq("id", excludeId);

    const { data, error, count } = await q
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + limit - 1);
    if (error) throw error;
    return { data: data ?? [], count: count ?? 0 };
  } catch (error) {
    console.error("Explore store search failed:", error);
    return null;
  }
}

import type { BrandCount } from "@/lib/brands";
import { isNetworkError } from "@/lib/fetch-with-retry";
import { supabase } from "@/lib/supabase";
import type { Brand, SuggestionStatus } from "@/lib/types/database";

/**
 * Brand and suggestion calls (migration 075). Before 075 is applied the
 * functions don't exist: the readers return null / [] and the app carries on
 * as it did, so nothing here may throw on a missing function or column.
 */

/** PostgREST / Postgres codes for "075 isn't applied here yet". */
const MISSING = new Set(["PGRST202", "PGRST205", "PGRST204", "42703", "42883", "42P01"]);

type PgError = { code?: string; message?: string } | null | undefined;

export function isMissingFeature(error: PgError): boolean {
  return !!error?.code && MISSING.has(error.code);
}

function logUnexpected(what: string, error: PgError) {
  if (isMissingFeature(error) || isNetworkError(error)) return;
  console.error(`${what} failed:`, error);
}

/**
 * The sub-category's brand pick-list, in the admin's order. [] when it has
 * none; null when brands aren't available (075 missing, or offline).
 */
export async function getBrandOptions(subcategoryId: string | null): Promise<Brand[] | null> {
  if (!subcategoryId) return [];
  const { data, error } = await supabase.rpc("get_brand_options", { p_subcategory_id: subcategoryId });
  if (error) {
    logUnexpected("Brand options", error);
    return null;
  }
  return ((data as Brand[] | null) ?? []).map(({ id, name, slug }) => ({ id, name, slug }));
}

/** Approved brands whose name matches, best first. [] on any problem. */
export async function searchBrands(query: string, limit = 20): Promise<Brand[]> {
  const q = query.trim();
  if (!q) return [];
  const { data, error } = await supabase.rpc("search_brands", { p_query: q, p_limit: limit });
  if (error) {
    logUnexpected("Brand search", error);
    return [];
  }
  return ((data as Brand[] | null) ?? []).map(({ id, name, slug }) => ({ id, name, slug }));
}

/** Brands of the live listings in a category (and sub-category), most listings first. [] on any problem. */
export async function getBrandCounts(category: string, subcategoryId: string | null): Promise<BrandCount[]> {
  const { data, error } = await supabase.rpc("get_brand_counts", {
    p_category: category,
    p_subcategory_id: subcategoryId,
  });
  if (error) {
    logUnexpected("Brand counts", error);
    return [];
  }
  type Row = { brand_id: string; name: string; slug: string; product_count: number | string };
  return ((data as Row[] | null) ?? [])
    .map((row) => ({ id: row.brand_id, name: row.name, slug: row.slug, count: Number(row.product_count) || 0 }))
    .filter((row) => row.count > 0);
}

export interface Suggested {
  id: string;
  name: string;
  status: SuggestionStatus;
}

/**
 * The database's own messages (too many suggestions, bad characters) are
 * written for sellers; anything else gets a plain retry line.
 */
function suggestionError(error: { code?: string; message?: string }): Error {
  if (error.code === "P0001" && error.message) return new Error(error.message);
  if (isMissingFeature(error)) return new Error("This isn't available yet. Please update the app later.");
  if (isNetworkError(error)) return new Error("No internet. Check your connection and try again.");
  return new Error("Couldn't send that. Please try again.");
}

function firstRow(data: unknown): Suggested {
  const row = (Array.isArray(data) ? data[0] : data) as Suggested | null | undefined;
  if (!row?.id) throw new Error("Couldn't send that. Please try again.");
  return { id: row.id, name: row.name, status: row.status ?? "pending" };
}

/**
 * "Other — type the brand": adds a brand waiting for approval (or returns the
 * existing one with that name). Throws an Error with a message to show.
 */
export async function suggestBrand(name: string, subcategoryId: string | null): Promise<Suggested> {
  const { data, error } = await supabase.rpc("suggest_brand", { p_name: name, p_subcategory_id: subcategoryId });
  if (error) throw suggestionError(error);
  return firstRow(data);
}

/** "Other…" sub-category: same as suggestBrand, inside one category. */
export async function suggestSubcategory(categoryId: string, name: string): Promise<Suggested> {
  const { data, error } = await supabase.rpc("suggest_subcategory", { p_category_id: categoryId, p_name: name });
  if (error) throw suggestionError(error);
  return firstRow(data);
}

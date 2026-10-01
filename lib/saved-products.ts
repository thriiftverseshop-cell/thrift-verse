import { attachStores, VISIBLE_SELLER_EMBED } from "@/lib/product-stores";
import { supabase } from "@/lib/supabase";
import type { Product, ProductWithStore } from "@/lib/types/database";

/**
 * Saved (hearted) listings — the `saved_products` table from migration 043.
 * Rows are private to their owner through RLS. No React here.
 */

// PostgREST codes for "table / function not in the schema cache" — the
// migration hasn't been applied yet.
const NOT_DEPLOYED = new Set(["PGRST205", "PGRST202"]);

function report(action: string, error: { code?: string }) {
  if (error.code && NOT_DEPLOYED.has(error.code)) {
    console.warn("Saved products need supabase/migrations/043_saved_products.sql applied.");
  } else {
    console.error(`Saved products ${action} failed:`, error);
  }
}

/** Ids the user has saved, newest first. null when they can't be loaded. */
export async function fetchSavedProductIds(userId: string): Promise<string[] | null> {
  const { data, error } = await supabase
    .from("saved_products")
    .select("product_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    report("load", error);
    return null;
  }
  return (data ?? []).map((row: { product_id: string }) => row.product_id);
}

/** Saves or unsaves one listing. false when the change didn't stick. */
export async function setProductSaved(userId: string, productId: string, saved: boolean): Promise<boolean> {
  const table = supabase.from("saved_products");
  const { error } = saved
    ? await table.upsert({ user_id: userId, product_id: productId }, { onConflict: "user_id,product_id", ignoreDuplicates: true })
    : await table.delete().eq("user_id", userId).eq("product_id", productId);
  if (error) {
    report(saved ? "save" : "unsave", error);
    return false;
  }
  return true;
}

/**
 * The user's saved listings with their stores, newest save first. Sold items
 * stay in (the Saved tab flips them to SOLD); deleted listings drop out, and
 * so do pieces from a store awaiting verification (listing_visible, migration
 * 050) — they come back once it's verified.
 */
export async function fetchSavedProducts(userId: string): Promise<ProductWithStore[] | null> {
  const { data, error } = await supabase
    .from("saved_products")
    .select(`created_at, products!inner(*, ${VISIBLE_SELLER_EMBED})`)
    .eq("user_id", userId)
    .eq("products.is_active", true)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    report("list", error);
    return null;
  }
  // A many-to-one embed returns one object per row (typed loosely as an array).
  type Row = { products: (Product & { seller_gate?: { listing_visible?: boolean } | null }) | null };
  const rows = (data ?? []) as unknown as Row[];
  return attachStores(
    rows.flatMap((row) =>
      row.products && row.products.seller_gate?.listing_visible !== false ? [row.products] : [],
    ),
  );
}

/** How many people saved each of the caller's own listings, by product id. */
export async function fetchMyListingSaveCounts(): Promise<Record<string, number>> {
  const { data, error } = await supabase.rpc("get_my_listing_save_counts");
  if (error) {
    report("count", error);
    return {};
  }
  return Object.fromEntries((data ?? []).map((row: { product_id: string; saves: number }) => [row.product_id, row.saves]));
}

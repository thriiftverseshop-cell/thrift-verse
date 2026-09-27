import { DEFAULT_FILTERS } from "@/lib/explore-filters";
import { searchProducts } from "@/lib/explore-search";
import { onlyVisibleSellers, VISIBLE_SELLER_EMBED } from "@/lib/product-stores";
import { supabase } from "@/lib/supabase";
import type { Category, ProductWithStore } from "@/lib/types/database";

/** Product page data beyond the listing itself (Flow 03 A). No React here. */

export interface SellerSummary {
  district: string | null;
  isVerified: boolean;
  /** Live listings (active, verified, available). */
  listingCount: number;
}

export async function fetchSellerSummary(storeId: string): Promise<SellerSummary> {
  const [profile, listings] = await Promise.all([
    supabase.from("profiles").select("seller_data, is_verified").eq("id", storeId).maybeSingle(),
    onlyVisibleSellers(
      supabase
        .from("products")
        .select(`id, ${VISIBLE_SELLER_EMBED}`, { count: "exact", head: true })
        .eq("store_id", storeId)
        .eq("is_active", true)
        .eq("verification_status", "verified")
        .eq("status", "available"),
    ),
  ]);
  const row = profile.data as { seller_data: { district?: string } | null; is_verified: boolean } | null;
  return {
    district: row?.seller_data?.district ?? null,
    isVerified: !!row?.is_verified,
    listingCount: listings.count ?? 0,
  };
}

/** Other live listings in the same category — "You may also like". */
export async function fetchSimilarProducts(product: ProductWithStore, limit = 10): Promise<ProductWithStore[]> {
  const page = await searchProducts({ query: "", category: product.category, filters: DEFAULT_FILTERS }, 0, limit + 1);
  return (page?.data ?? []).filter((p) => p.id !== product.id).slice(0, limit);
}

export interface ProductFact {
  label: string;
  value: string;
}

function prettify(key: string) {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * The details table: Condition, Size, Category first (the three a thrifter
 * scans for), then every other field the seller filled in, labelled by the
 * category definition when it still exists.
 */
export function productFacts(
  product: Pick<ProductWithStore, "condition" | "details" | "category">,
  category?: Category,
): ProductFact[] {
  const details = product.details ?? {};
  const filled = (value: unknown) => value != null && String(value).trim() !== "";
  const labelFor = (key: string) => category?.fields.find((f) => f.key === key)?.label ?? prettify(key);

  const facts: ProductFact[] = [];
  if (filled(product.condition)) facts.push({ label: "Condition", value: String(product.condition) });
  if (filled(details.size)) facts.push({ label: "Size", value: String(details.size) });
  facts.push({ label: "Category", value: product.category });

  const order = category ? category.fields.map((f) => f.key) : Object.keys(details);
  const rest = [...order, ...Object.keys(details).filter((key) => !order.includes(key))];
  for (const key of rest) {
    if (key === "size" || !filled(details[key])) continue;
    facts.push({ label: labelFor(key), value: String(details[key]) });
  }
  return facts;
}

import { DEFAULT_FILTERS } from "@/lib/explore-filters";
import { searchProducts } from "@/lib/explore-search";
import { onlyVisibleSellers, VISIBLE_SELLER_EMBED } from "@/lib/product-stores";
import { supabase } from "@/lib/supabase";
import type { ProductWithStore } from "@/lib/types/database";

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

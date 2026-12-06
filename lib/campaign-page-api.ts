import { isNetworkError } from "@/lib/fetch-with-retry";
import { toCampaignPage, type CampaignPage, type CampaignPageRow, type OfferProductFilter } from "@/lib/campaign-page";
import { attachStores, onlyVisibleSellers, VISIBLE_SELLER_EMBED } from "@/lib/product-stores";
import { supabase } from "@/lib/supabase";
import type { ProductWithStore } from "@/lib/types/database";

/** Supabase reads for the campaign page (migration 073). Never throw. */

export type CampaignPageLoad =
  | { ok: true; page: CampaignPage }
  /** unsupported: the server predates 073 — show the giveaway alone. */
  | { ok: false; reason: "not_found" | "offline" | "failed" | "unsupported" };

export async function fetchCampaignPage(slug: string): Promise<CampaignPageLoad> {
  try {
    const { data, error } = await supabase.rpc("get_campaign_page", { p_slug: slug });
    if (error) {
      // Not migrated yet (073): the screen falls back to the giveaway alone.
      if (error.code === "PGRST202") return { ok: false, reason: "unsupported" };
      if (isNetworkError(error)) return { ok: false, reason: "offline" };
      console.error("get_campaign_page RPC failed:", error);
      return { ok: false, reason: "failed" };
    }
    if (!data) return { ok: false, reason: "not_found" };
    return { ok: true, page: toCampaignPage(data as CampaignPageRow) };
  } catch (error) {
    console.error("Unexpected error in fetchCampaignPage:", error);
    return { ok: false, reason: isNetworkError(error) ? "offline" : "failed" };
  }
}

/**
 * Listings the campaign's offers cover, newest first: the same buyer-visible
 * rules as Explore (active, verified, in stock, visible seller). null on
 * failure. The cards work out the sale price themselves (usePlatformOffers).
 */
export async function fetchOfferProducts(filter: OfferProductFilter, limit = 20): Promise<ProductWithStore[] | null> {
  try {
    let q: any = supabase
      .from("products")
      .select(`*, ${VISIBLE_SELLER_EMBED}`)
      .eq("is_active", true)
      .eq("verification_status", "verified")
      .eq("status", "available")
      .gt("availability_count", 0);
    q = onlyVisibleSellers(q);
    if (!filter.all) {
      const parts: string[] = [];
      if (filter.categoryIds.length) parts.push(`category_id.in.(${filter.categoryIds.join(",")})`);
      if (filter.subcategoryIds.length) parts.push(`subcategory_id.in.(${filter.subcategoryIds.join(",")})`);
      if (parts.length === 0) return [];
      q = q.or(parts.join(","));
    }
    const { data, error } = await q.order("created_at", { ascending: false }).order("id").limit(limit);
    if (error) throw error;
    return await attachStores(data ?? []);
  } catch (error) {
    console.error("Campaign offer products failed:", error);
    return null;
  }
}

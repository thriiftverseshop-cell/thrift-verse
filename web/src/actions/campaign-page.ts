'use server';

import { PRODUCT_CARD_COLUMNS } from '@/lib/db/columns';
import { OFFER_PRODUCT_COLUMNS } from '@/lib/db/offer-columns';
import {
  toCampaignPage,
  type CampaignPage,
  type CampaignPageRow,
  type OfferProductFilter,
} from '@/lib/campaign-page';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  onlyVisibleSellers,
  VISIBLE_SELLER_EMBED,
  withoutSellerGate,
} from '@/lib/seller-visibility';

// The campaign page (app migration 073), read through get_campaign_page:
// basics, linked live offers and the linked free delivery. Draft, deleted and
// unknown campaigns come back null.

/** One campaign page, or null (unknown, draft, deleted, or 073 not applied). */
export async function getCampaignPage(slug: string): Promise<CampaignPage | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc('get_campaign_page', { p_slug: slug });
    if (error) {
      if (error.code !== 'PGRST202') console.error('getCampaignPage failed:', error);
      return null;
    }
    return data ? toCampaignPage(data as CampaignPageRow) : null;
  } catch (error) {
    console.error('getCampaignPage unexpected error:', error);
    return null;
  }
}

/** Live campaigns' links, for the sitemap. [] on any failure. */
export async function getLiveCampaignSlugs(): Promise<{ slug: string; updatedAt: string | null }[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc('get_live_campaign_slugs');
    if (error) {
      if (error.code !== 'PGRST202') console.error('getLiveCampaignSlugs failed:', error);
      return [];
    }
    return ((data ?? []) as { slug: string; updated_at: string | null }[]).map((row) => ({
      slug: row.slug,
      updatedAt: row.updated_at,
    }));
  } catch (error) {
    console.error('getLiveCampaignSlugs unexpected error:', error);
    return [];
  }
}

/**
 * Listings the campaign's offers cover, newest first, with the same
 * buyer-visible rules as the shop (active, verified, in stock, visible
 * seller). ProductCard works out the sale price itself. [] on failure.
 */
export async function getOfferProducts(
  filter: OfferProductFilter,
  limit = 24
): Promise<CatalogueProduct[]> {
  try {
    const supabase = createServiceRoleClient();
    let query = onlyVisibleSellers(
      supabase
        .from('products')
        .select(`${PRODUCT_CARD_COLUMNS},${OFFER_PRODUCT_COLUMNS}, ${VISIBLE_SELLER_EMBED}`)
        .eq('is_active', true)
        .eq('verification_status', 'verified')
        .eq('status', 'available')
        .gt('availability_count', 0)
    );
    if (!filter.all) {
      const parts: string[] = [];
      if (filter.categoryIds.length) parts.push(`category_id.in.(${filter.categoryIds.join(',')})`);
      if (filter.subcategoryIds.length) parts.push(`subcategory_id.in.(${filter.subcategoryIds.join(',')})`);
      if (parts.length === 0) return [];
      query = query.or(parts.join(','));
    }
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .order('id')
      .limit(limit);
    if (error) throw error;

    const rows = (data ?? []) as unknown as (Omit<CatalogueProduct, 'store'> & { seller_gate?: unknown })[];
    const storeIds = [...new Set(rows.map((p) => p.store_id))];
    if (storeIds.length === 0) return [];
    const { data: stores } = await supabase
      .from('profiles')
      .select('id, name, store_username, currency')
      .in('id', storeIds);
    const storeById = new Map((stores ?? []).map((s) => [s.id, s]));

    return rows.map((row) => ({
      ...withoutSellerGate(row),
      store: (storeById.get(row.store_id) as CatalogueProduct['store']) ?? null,
    }));
  } catch (error) {
    console.error('getOfferProducts failed:', error);
    return [];
  }
}

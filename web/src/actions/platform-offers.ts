'use server';

import { unstable_cache } from 'next/cache';
import { resolveCheckoutDiscount } from '@/lib/checkout/checkout-discount';
import { quoteCheckoutLines } from '@/lib/checkout/server-pricing';
import type { LivePlatformOffer } from '@/lib/platform-offers';
import { createServiceRoleClient } from '@/lib/supabase/server';

// Thriftverse offers (app migration 072): discounts Thriftverse pays for.
// The live AUTOMATIC offers drive the sale prices on cards, the product page
// and the cart (lib/platform-offers does the math). Display only: every order
// path re-prices on the server through lib/checkout/checkout-discount.

function toNumber(value: unknown): number | null {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function fetchLivePlatformOffers(): Promise<LivePlatformOffer[]> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc('get_live_platform_offers');
  if (error) {
    // Before 072 is applied the function doesn't exist. That is a steady
    // state, so it is cached as "no offers" like any other answer; any other
    // failure throws, which unstable_cache doesn't keep, so the next call retries.
    if (error.code === 'PGRST202' || /could not find the function/i.test(error.message ?? '')) {
      return [];
    }
    throw new Error(error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
    discount_type: row.discount_type === 'fixed' ? 'fixed' : 'percent',
    value: toNumber(row.value) ?? 0,
    max_discount: toNumber(row.max_discount),
    min_order: toNumber(row.min_order),
    all_categories: row.all_categories === true,
    category_ids: Array.isArray(row.category_ids) ? row.category_ids.map(String) : [],
    subcategory_ids: Array.isArray(row.subcategory_ids) ? row.subcategory_ids.map(String) : [],
    only_existing_prices: row.only_existing_prices !== false,
    effective_start: String(row.effective_start ?? ''),
    ends_at: row.ends_at ? String(row.ends_at) : null,
    campaign_id: row.campaign_id ? String(row.campaign_id) : null,
  }));
}

const cachedLivePlatformOffers = unstable_cache(
  fetchLivePlatformOffers,
  ['live-platform-offers'],
  { revalidate: 300, tags: ['platform-offers'] }
);

/** Live automatic Thriftverse offers, cached ~5 minutes. [] on any error. */
export async function getLivePlatformOffers(): Promise<LivePlatformOffer[]> {
  try {
    return await cachedLivePlatformOffers();
  } catch (error) {
    console.error('getLivePlatformOffers failed:', error);
    return [];
  }
}

export interface CheckoutDiscountPreview {
  /** What applies: none, the automatic offer, or the typed code. */
  applied:
    | null
    | {
        kind: 'auto' | 'platform_code' | 'seller' | 'admin';
        /** "Thriftverse offer", the offer's name, or the code. */
        label: string;
        /** The code in effect (send it with the order), or null for an automatic offer. */
        code: string | null;
        discount: number;
        /** product id → Rs off ONE unit (Thriftverse offers only). */
        unitDiscounts: Record<string, number>;
      };
  /** The typed code saved less than the automatic offer, which was kept. */
  codeLostToAuto: boolean;
}

/**
 * The checkout page's preview of the item discount, worked out exactly as the
 * order will be (same stacking, same server prices). Display only.
 */
export async function previewCheckoutDiscount(params: {
  lines: { productId: string; quantity: number }[];
  sellerId?: string | null;
  code?: string | null;
  buyerEmail?: string | null;
}): Promise<{ ok: true; preview: CheckoutDiscountPreview } | { ok: false; error: string }> {
  try {
    const quote = await quoteCheckoutLines({
      lines: params.lines,
      sellerId: params.sellerId ?? undefined,
    });
    if (!quote.ok) return quote;

    const resolved = await resolveCheckoutDiscount({
      sellerId: quote.sellerId,
      lines: quote.lines,
      itemsSubtotal: quote.itemsSubtotal,
      code: params.code,
      buyerEmail: params.buyerEmail?.includes('@') ? params.buyerEmail : null,
    });
    if (!resolved.ok) return resolved;

    const { discount, discountAmount, codeLostToAuto } = resolved.result;
    let applied: CheckoutDiscountPreview['applied'] = null;
    if (discount.kind === 'platform') {
      const isCode = discount.quote.mode === 'code';
      applied = {
        kind: isCode ? 'platform_code' : 'auto',
        label: isCode ? (discount.quote.code ?? 'Thriftverse offer') : 'Thriftverse offer',
        code: isCode ? discount.quote.code : null,
        discount: discountAmount,
        unitDiscounts: Object.fromEntries(
          discount.quote.lines
            .filter((line) => line.unit_discount > 0)
            .map((line) => [line.product_id, line.unit_discount])
        ),
      };
    } else if (discount.kind === 'seller' || discount.kind === 'admin') {
      applied = {
        kind: discount.kind,
        label: discount.offer.code,
        code: discount.offer.code,
        discount: discountAmount,
        unitDiscounts: {},
      };
    }
    return { ok: true, preview: { applied, codeLostToAuto } };
  } catch (error) {
    console.error('previewCheckoutDiscount failed:', error);
    return { ok: false, error: 'Could not check offers right now.' };
  }
}

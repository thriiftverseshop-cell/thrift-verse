'use server';

import { getLivePlatformOffers } from '@/actions/platform-offers';
import { productBrandName } from '@/lib/brands';
import { selectWithBrandColumns, selectWithOfferColumns } from '@/lib/db/offer-columns';
import { bestAutoOffer, offerBadgeText } from '@/lib/platform-offers';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { getOriginalPriceRange } from '@/utils/formatPrice';

export interface CartProductDetails {
  id: string;
  brand: string | null;
  size: string | null;
  condition: string | null;
  originalPrice: number | null;
  available: boolean;
  /**
   * A live Thriftverse offer on this item (072): Rs off one unit and its badge.
   * A hint for the cart: the checkout prices the whole order (one offer per
   * order, minimum orders), and the server charges that.
   */
  offer: { unitDiscount: number; badge: string } | null;
}

export interface CartStoreDetails {
  id: string;
  username: string | null;
  avatar: string | null;
  isVerified: boolean;
  district: string | null;
}

export interface CartDetails {
  products: Record<string, CartProductDetails>;
  stores: Record<string, CartStoreDetails>;
}

interface ProductRow {
  id: string;
  store_id: string;
  price: number;
  condition: string | null;
  details: Record<string, string | number | null> | null;
  availability_count: number;
  is_active: boolean | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  price_changed_at?: string | null;
  brand_name?: string | null;
}

interface StoreRow {
  id: string;
  store_username: string | null;
  profile_image: string | null;
  is_verified: boolean | null;
  district: string | null;
}

const text = (value: string | number | null | undefined) =>
  value != null && String(value).trim() ? String(value) : null;

/**
 * What the cart and checkout show beyond what the browser saved when an item was
 * added: brand, size, what it used to cost, whether it is still for sale, and the
 * store. Display only. The server re-checks stock and price when an order is
 * placed.
 */
export async function getCartDetails(productIds: string[]): Promise<CartDetails> {
  const details: CartDetails = { products: {}, stores: {} };
  if (productIds.length === 0) return details;

  const supabase = createServiceRoleClient();
  const [{ data: products, error }, liveOffers] = await Promise.all([
    selectWithOfferColumns(
      'id, store_id, price, condition, details, availability_count, is_active',
      (withOffers) =>
        selectWithBrandColumns(withOffers, (columns) =>
          supabase.from('products').select(columns).in('id', productIds)
        )
    ),
    getLivePlatformOffers(),
  ]);
  if (error) throw error;

  for (const row of (products ?? []) as unknown as ProductRow[]) {
    const original = getOriginalPriceRange(row.details)?.min ?? NaN;
    const available = row.is_active !== false && row.availability_count > 0;
    const best = available ? bestAutoOffer(row, liveOffers) : null;
    details.products[row.id] = {
      id: row.id,
      // The picked brand (075), else the seller's old free-text answer.
      brand: productBrandName(row, { legacyKeys: false }),
      size: text(row.details?.size),
      condition: row.condition,
      originalPrice: original > row.price ? original : null,
      available,
      offer: best ? { unitDiscount: best.discount, badge: offerBadgeText(best.offer) } : null,
    };
  }

  const storeIds = Array.from(
    new Set(((products ?? []) as unknown as ProductRow[]).map((row) => row.store_id))
  );
  // Named columns only: profiles also holds seller PII.
  const { data: stores } = await supabase
    .from('profiles')
    .select('id, store_username, profile_image, is_verified, district:seller_data->>district')
    .in('id', storeIds);

  for (const row of (stores ?? []) as unknown as StoreRow[]) {
    details.stores[row.id] = {
      id: row.id,
      username: row.store_username,
      avatar: row.profile_image?.startsWith('http') ? row.profile_image : null,
      isVerified: row.is_verified === true,
      district: row.district,
    };
  }
  return details;
}

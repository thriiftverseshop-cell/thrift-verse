'use server';

import { createServiceRoleClient } from '@/lib/supabase/server';

export interface CartProductDetails {
  id: string;
  brand: string | null;
  size: string | null;
  condition: string | null;
  originalPrice: number | null;
  available: boolean;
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
  const { data: products, error } = await supabase
    .from('products')
    .select('id, store_id, price, condition, details, availability_count, is_active')
    .in('id', productIds);
  if (error) throw error;

  for (const row of (products ?? []) as ProductRow[]) {
    const original = parseFloat(
      String(row.details?.original_price ?? '').replace(/[^0-9.]/g, '')
    );
    details.products[row.id] = {
      id: row.id,
      brand: text(row.details?.brand),
      size: text(row.details?.size),
      condition: row.condition,
      originalPrice: original > row.price ? original : null,
      available: row.is_active !== false && row.availability_count > 0,
    };
  }

  const storeIds = Array.from(
    new Set(((products ?? []) as ProductRow[]).map((row) => row.store_id))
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

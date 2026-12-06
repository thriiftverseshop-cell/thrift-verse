import type { CatalogueProduct } from '@/lib/seo/catalogue-types';

/**
 * Just what a client price on the homepage (HomePrices) reads: the price, the
 * seller's original price, stock and the Thriftverse-offer columns. The home
 * blocks around them are server rendered, so passing the whole product would
 * put its description and the rest into the page payload for nothing.
 *
 * Kept out of HomePrices because a 'use client' module's exports can't be
 * called on the server.
 */
export function priceFields(product: CatalogueProduct) {
  const original = product.details?.original_price;
  return {
    id: product.id,
    price: product.price,
    details: original != null ? { original_price: original } : null,
    availability_count: product.availability_count,
    category_id: product.category_id ?? null,
    subcategory_id: product.subcategory_id ?? null,
    price_changed_at: product.price_changed_at ?? null,
    currency: product.store?.currency || 'NPR',
  };
}

export type PriceFields = ReturnType<typeof priceFields>;

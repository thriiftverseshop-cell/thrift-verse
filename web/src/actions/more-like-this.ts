'use server';

import { getSeoCatalogue } from '@/actions/catalogue';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';

export interface MoreLikeThisPage {
  products: CatalogueProduct[];
  hasMore: boolean;
}

/**
 * A page of the product page's "More like this": the same category first, then
 * everything else, from the catalogue snapshot the marketplace already caches.
 * The page renders the first one on the server and scrolls in the rest.
 */
export async function getMoreLikeThis(
  productId: string,
  category: string,
  offset: number,
  limit = 12
): Promise<MoreLikeThisPage> {
  const { products } = await getSeoCatalogue();
  const others = products.filter((p) => p.id !== productId);
  const ordered = [
    ...others.filter((p) => p.category === category),
    ...others.filter((p) => p.category !== category),
  ];

  return {
    products: ordered.slice(offset, offset + limit),
    hasMore: offset + limit < ordered.length,
  };
}

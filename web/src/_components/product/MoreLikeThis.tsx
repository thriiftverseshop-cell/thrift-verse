'use client';

import { getMoreLikeThis } from '@/actions/more-like-this';
import Masonry from '@/_components/common/Masonry';
import ProductCard from '@/_components/ProductCard';
import { skeletonItems } from '@/_components/ProductCardSkeleton';
import { pinHeight } from '@/lib/card-layout';
import type { CatalogueProduct } from '@/lib/seo/catalogue-types';
import { useEffect, useRef, useState } from 'react';

interface MoreLikeThisProps {
  productId: string;
  category: string;
  /** The first page, rendered on the server so it is in the HTML. */
  initialProducts: CatalogueProduct[];
  initialHasMore: boolean;
  fallbackCurrency: string;
}

// Pages already scrolled in, per product, for the visit: going back to a
// product shows them at once and keeps the scroll position. Empty on the first
// page load, so hydration renders the server's first page.
const loaded = new Map<string, { products: CatalogueProduct[]; hasMore: boolean }>();

/**
 * "More like this" with infinite scroll: the next page loads as the end comes
 * near, with skeleton cards standing in until it arrives.
 */
export default function MoreLikeThis({
  productId,
  category,
  initialProducts,
  initialHasMore,
  fallbackCurrency,
}: MoreLikeThisProps) {
  const [products, setProducts] = useState(
    () => loaded.get(productId)?.products ?? initialProducts
  );
  const [hasMore, setHasMore] = useState(
    () => loaded.get(productId)?.hasMore ?? initialHasMore
  );
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loaded.set(productId, { products, hasMore });
  }, [productId, products, hasMore]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || loadingRef.current) return;
        loadingRef.current = true;
        setLoading(true);
        getMoreLikeThis(productId, category, products.length)
          .then((page) => {
            setProducts((prev) => [...prev, ...page.products]);
            setHasMore(page.hasMore);
          })
          .catch(() => setHasMore(false))
          .finally(() => {
            loadingRef.current = false;
            setLoading(false);
          });
      },
      { rootMargin: '600px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [productId, category, products.length, hasMore]);

  if (products.length === 0) return null;

  return (
    <section className="mx-auto max-w-[1440px] px-3 pt-10 pb-12 sm:px-5 md:pt-12 md:pb-16">
      <h2 className="mb-3 text-center text-[17px] font-extrabold tracking-[-0.02em] md:mb-6 md:text-[22px]">
        More like this
      </h2>
      <Masonry
        items={[
          ...products.map((p) => ({
            key: p.id,
            height: pinHeight(p.id),
            node: (
              <ProductCard
                product={p}
                currency={p.store?.currency || fallbackCurrency}
                varyAspect
              />
            ),
          })),
          ...(loading ? skeletonItems(6) : []),
        ]}
      />
      <div ref={sentinelRef} className="h-1" />
      {loading && (
        <p role="status" className="sr-only">
          Loading more products
        </p>
      )}
    </section>
  );
}

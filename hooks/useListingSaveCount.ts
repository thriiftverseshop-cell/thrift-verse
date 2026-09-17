import { fetchMyListingSaveCounts } from "@/lib/saved-products";
import { useEffect, useState } from "react";

/**
 * How many people saved one of the viewer's own listings — for the seller's
 * "3 people saved this" line on the product page. 0 until loaded, and when
 * `enabled` is false (someone else's listing).
 */
export function useListingSaveCount(productId: string | undefined, enabled: boolean) {
  const [loaded, setLoaded] = useState<{ productId: string; count: number } | null>(null);

  useEffect(() => {
    if (!productId || !enabled) return;
    let active = true;
    fetchMyListingSaveCounts().then((counts) => {
      if (active) setLoaded({ productId, count: counts[productId] ?? 0 });
    });
    return () => {
      active = false;
    };
  }, [productId, enabled]);

  if (!enabled || loaded === null || loaded.productId !== productId) return 0;
  return loaded.count;
}

import type { Product } from "@/lib/types/database";
import { REEL_LIMITS } from "@/lib/types/reels";
import { useCallback, useState } from "react";

/**
 * The 1–5 listings a reel sells, kept as the listings themselves rather than
 * ids into whatever the tag sheet has loaded — so searching for another item
 * can never drop one that's already tagged. `pool` is what a tap can add from.
 */
export function useTagSelection(pool: Product[], initial: Product[] = []) {
  const [selected, setSelected] = useState<Product[]>(initial);

  const toggle = useCallback(
    (productId: string) => {
      setSelected((current) => {
        if (current.some((product) => product.id === productId)) {
          return current.filter((product) => product.id !== productId);
        }
        if (current.length >= REEL_LIMITS.maxItems) return current;
        const product = pool.find((item) => item.id === productId);
        return product ? [...current, product] : current;
      });
    },
    [pool],
  );

  return { selected, selectedIds: selected.map((product) => product.id), toggle, setSelected };
}

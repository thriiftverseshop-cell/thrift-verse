import { countProducts, type ProductSearch } from "@/lib/explore-search";
import { useEffect, useState } from "react";

/**
 * Live number of listings matching a search while the Filters sheet is open —
 * "Show 96 finds". Waits for edits to settle before asking the server.
 */
export function useMatchCount(search: ProductSearch, enabled: boolean) {
  const [result, setResult] = useState<{ key: string; count: number | null } | null>(null);
  const key = JSON.stringify(search);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const timer = setTimeout(() => {
      countProducts(JSON.parse(key) as ProductSearch).then((count) => {
        if (active) setResult({ key, count });
      });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, enabled]);

  return result?.key === key ? result.count : null;
}

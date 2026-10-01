import type { SavedFilter, SavedSort } from "@/lib/saved-filters";
import { useEffect, useState } from "react";

const UNDO_MS = 4000;

interface Removed {
  productId: string;
  title: string;
  /** Changes on every removal, so a second unsave restarts the timer. */
  at: number;
}

/**
 * Saved tab controls: the Available / Sold filter, the sort sheet, and the
 * "Removed · Undo" snackbar after unsaving. `toggleSave` comes from
 * useSavedProducts — undo just saves the item again.
 */
export function useSavedTab(toggleSave: (productId: string) => void) {
  const [filter, setFilter] = useState<SavedFilter>("all");
  const [sort, setSort] = useState<SavedSort>("recent");
  const [sortOpen, setSortOpen] = useState(false);
  const [removed, setRemoved] = useState<Removed | null>(null);

  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [removed]);

  return {
    filter,
    setFilter,
    sort,
    setSort,
    sortOpen,
    openSort: () => setSortOpen(true),
    closeSort: () => setSortOpen(false),
    removed,
    remove: (product: { id: string; title: string }) => {
      toggleSave(product.id);
      setRemoved({ productId: product.id, title: product.title, at: Date.now() });
    },
    undo: () => {
      if (!removed) return;
      toggleSave(removed.productId);
      setRemoved(null);
    },
    dismissRemoved: () => setRemoved(null),
  };
}

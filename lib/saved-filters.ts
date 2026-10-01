import type { Product } from "@/lib/types/database";

/** Saved tab controls: which saves to show and in what order. No React here. */
export type SavedFilter = "all" | "available" | "sold";
export type SavedSort = "recent" | "price-asc" | "price-desc";

export const SAVED_FILTERS: { value: SavedFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "available", label: "Available" },
  { value: "sold", label: "Sold" },
];

export const SAVED_SORTS: { value: SavedSort; label: string }[] = [
  { value: "recent", label: "Recently saved" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

/** A one-of-one that sold. */
export function isSoldListing(product: Pick<Product, "status">): boolean {
  return product.status === "out_of_stock";
}

export function countSaved(products: Pick<Product, "status">[]): Record<SavedFilter, number> {
  const sold = products.filter(isSoldListing).length;
  return { all: products.length, available: products.length - sold, sold };
}

/** `products` arrive newest save first, so "recent" keeps their order. */
export function filterAndSortSaved<T extends Pick<Product, "status" | "price">>(
  products: T[],
  filter: SavedFilter,
  sort: SavedSort,
): T[] {
  const shown = filter === "all" ? products : products.filter((p) => isSoldListing(p) === (filter === "sold"));
  if (sort === "recent") return shown;
  return [...shown].sort((a, b) => (sort === "price-asc" ? a.price - b.price : b.price - a.price));
}

import type { LineIconName } from "@/components/_atomic/atoms";
import type { ProductCategory } from "@/constants/categories";

export interface HomeCategoryItem {
  /** undefined = All (no filter). */
  category?: ProductCategory;
  label: string;
  icon: LineIconName;
}

/**
 * One line icon per category — Home's circles and the shopping-picks tiles.
 * Keyed by the admin-managed names (migration 014), plus the names 014
 * retired, which old listings and saved picks may still carry.
 */
const CATEGORY_ICONS: Record<string, LineIconName> = {
  Clothing: "tee",
  Shoes: "shoe",
  "Accessories & Jewelry": "gem",
  Bags: "handbag",
  Electronics: "phone",
  Furniture: "store",
  Books: "book",
  Toys: "package",
  Sports: "flag",
  "Home & Garden": "plant",
  "Beauty & Health": "heart",
  Automotive: "truck",
  Other: "grid",
  Accessories: "sunglasses",
  Jewelry: "gem",
  "Home & Decor": "plant",
};

/** A category's icon; a category the admin adds later gets the grid. */
export function categoryIcon(category: string): LineIconName {
  return CATEGORY_ICONS[category] ?? "grid";
}

// Labels have ~58px under their circle; the filter still uses the full name.
const SHORT_LABELS: Record<string, string> = {
  "Accessories & Jewelry": "Accessories",
  "Home & Garden": "Home",
  "Beauty & Health": "Beauty",
  "Home & Decor": "Home",
};

/** "All" first, then every live category (admin order) so each one filters Explore. */
export function homeCategoryItems(categories: ProductCategory[]): HomeCategoryItem[] {
  return [
    { label: "All", icon: "hanger" },
    ...categories.map((category) => ({
      category,
      label: SHORT_LABELS[category] ?? category,
      icon: categoryIcon(category),
    })),
  ];
}

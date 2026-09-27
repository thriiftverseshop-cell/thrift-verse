import type { LineIconName } from "@/components/_atomic/atoms";
import { PRODUCT_CATEGORIES, type ProductCategory } from "@/constants/categories";

export interface HomeCategoryItem {
  /** undefined = All (no filter). */
  category?: ProductCategory;
  label: string;
  icon: LineIconName;
}

/** One line icon per category — Home's circles and the shopping-picks tiles. */
export const CATEGORY_ICONS: Record<ProductCategory, LineIconName> = {
  Clothing: "tee",
  Shoes: "shoe",
  Accessories: "sunglasses",
  Bags: "handbag",
  Jewelry: "gem",
  "Home & Decor": "plant",
  Electronics: "phone",
  Books: "book",
  Other: "grid",
};

// Labels have ~58px under their circle; the filter still uses the full name.
const SHORT_LABELS: Partial<Record<ProductCategory, string>> = {
  "Home & Decor": "Home",
};

/** "All" first, then every real product category so each one filters Explore. */
export const HOME_CATEGORIES: HomeCategoryItem[] = [
  { label: "All", icon: "hanger" },
  ...PRODUCT_CATEGORIES.map((category) => ({
    category,
    label: SHORT_LABELS[category] ?? category,
    icon: CATEGORY_ICONS[category],
  })),
];

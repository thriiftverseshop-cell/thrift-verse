import type { ProductCategory } from "@/constants/categories";
import { type ClothingSize, isClothingSize, productMatchesSize } from "@/lib/size-preference";
import type { ProductWithStore } from "@/lib/types/database";

/**
 * The buyer's picks for "Picked for you": the categories they shop, their
 * clothing size and their shoe size. Saved on the profile
 * (profiles.shopping_preferences, migration 051) and, for guests, on the
 * device. Pure data, no React or Supabase.
 */

/** EU shoe sizes — what sellers here list shoes in. */
export const SHOE_SIZES = ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"] as const;
export type ShoeSize = (typeof SHOE_SIZES)[number];

/**
 * The live categories (migration 014's names). Picks are saved by name on the
 * profile, so this list is the set a saved pick may hold; picksFilter's
 * "everything else" is built from it too.
 */
const SHOPPING_CATEGORIES = [
  "Clothing",
  "Shoes",
  "Accessories & Jewelry",
  "Bags",
  "Electronics",
  "Furniture",
  "Books",
  "Toys",
  "Sports",
  "Home & Garden",
  "Beauty & Health",
  "Automotive",
  "Other",
];

/** Names 014 merged away — a pick saved under one carries over to its new home. */
const RETIRED_CATEGORIES: Record<string, string> = {
  Accessories: "Accessories & Jewelry",
  Jewelry: "Accessories & Jewelry",
  "Home & Decor": "Home & Garden",
};

/** Every category but "Other", which nobody sets out to shop for. */
export const PICKABLE_CATEGORIES = SHOPPING_CATEGORIES.filter((category) => category !== "Other");

/** Saved or linked category names as picks: retired names moved on, unknown ones dropped, list order. */
function knownCategories(names: unknown[]): ProductCategory[] {
  const wanted = new Set(names.map((name) => (typeof name === "string" ? (RETIRED_CATEGORIES[name] ?? name) : name)));
  return SHOPPING_CATEGORIES.filter((category) => wanted.has(category));
}

export interface ShoppingPicks {
  categories: ProductCategory[];
  clothingSize: ClothingSize | null;
  shoeSize: ShoeSize | null;
}

export interface ShoppingPreferences extends ShoppingPicks {
  /** When they saved or skipped the picker; null = never asked. */
  answeredAt: string | null;
}

export const NO_PICKS: ShoppingPreferences = {
  categories: [],
  clothingSize: null,
  shoeSize: null,
  answeredAt: null,
};

/** Device copy of the picks — guests, and the fallback before the profile loads. */
export const SHOPPING_PREFERENCES_STORAGE_KEY = "buyer.shoppingPreferences";

export function isShoeSize(value: unknown): value is ShoeSize {
  return typeof value === "string" && (SHOE_SIZES as readonly string[]).includes(value);
}

/** Whatever was stored, as preferences — unknown categories and sizes dropped. */
export function parsePreferences(raw: unknown): ShoppingPreferences {
  if (!raw || typeof raw !== "object") return NO_PICKS;
  const value = raw as Record<string, unknown>;
  const categories = Array.isArray(value.categories)
    ? knownCategories(value.categories)
    : [];
  return {
    categories,
    clothingSize: isClothingSize(value.clothingSize) ? value.clothingSize : null,
    shoeSize: isShoeSize(value.shoeSize) ? value.shoeSize : null,
    answeredAt: typeof value.answeredAt === "string" ? value.answeredAt : null,
  };
}

/** Clothing size shows when they picked Clothing, or picked no category at all. */
export function asksClothingSize(categories: ProductCategory[]): boolean {
  return categories.length === 0 || categories.includes("Clothing");
}

export function asksShoeSize(categories: ProductCategory[]): boolean {
  return categories.length === 0 || categories.includes("Shoes");
}

/**
 * The picks that actually apply: a size is kept only while its category is
 * in play, so un-picking Shoes also drops the shoe size.
 */
export function effectivePicks(picks: ShoppingPicks): ShoppingPicks {
  return {
    categories: picks.categories,
    clothingSize: asksClothingSize(picks.categories) ? picks.clothingSize : null,
    shoeSize: asksShoeSize(picks.categories) ? picks.shoeSize : null,
  };
}

export function hasPicks(picks: ShoppingPicks): boolean {
  const applied = effectivePicks(picks);
  return applied.categories.length > 0 || applied.clothingSize !== null || applied.shoeSize !== null;
}

export interface PickChip {
  key: string;
  /** "Clothing", "Size M", "EU 40". */
  label: string;
  /** The picks with this one taken out. */
  without: ShoppingPicks;
}

/** Each pick on its own — Explore's removable chips. */
export function picksChips(picks: ShoppingPicks): PickChip[] {
  const applied = effectivePicks(picks);
  return [
    ...applied.categories.map((category) => ({
      key: `category:${category}`,
      label: category,
      without: effectivePicks({ ...applied, categories: applied.categories.filter((c) => c !== category) }),
    })),
    ...(applied.clothingSize
      ? [{ key: "clothing-size", label: `Size ${applied.clothingSize}`, without: { ...applied, clothingSize: null } }]
      : []),
    ...(applied.shoeSize
      ? [{ key: "shoe-size", label: `EU ${applied.shoeSize}`, without: { ...applied, shoeSize: null } }]
      : []),
  ];
}

/** The picks as a stable string — a cache key that only changes when the picks do. null with none. */
export function picksKey(picks: ShoppingPicks): string | null {
  return hasPicks(picks) ? JSON.stringify(effectivePicks(picks)) : null;
}

/**
 * The short label after "Picked for you ·" on Home: "Clothing · M",
 * "3 picks · M · EU 40". null with nothing picked.
 */
export function picksShortLabel(picks: ShoppingPicks): string | null {
  const applied = effectivePicks(picks);
  const { categories } = applied;
  const parts = [
    ...(categories.length === 1 ? [categories[0]] : categories.length > 1 ? [`${categories.length} picks`] : []),
    ...(applied.clothingSize ? [applied.clothingSize] : []),
    ...(applied.shoeSize ? [`EU ${applied.shoeSize}`] : []),
  ];
  return parts.length ? parts.join(" · ") : null;
}

/** "Clothing", "Bags", "Size M", "EU 40" — every pick spelled out (Settings). */
export function picksLabels(picks: ShoppingPicks): string[] {
  return picksChips(picks).map((chip) => chip.label);
}

/**
 * Whether a listing is in the given EU shoe size. Size is seller-typed text
 * ("40", "EU 40", "Size 40.5"): the number as a whole number, so "40" never
 * matches "140".
 */
export function productMatchesShoeSize(product: ProductWithStore, size: ShoeSize): boolean {
  const text = (product as { details?: Record<string, unknown> | null }).details?.size;
  if (typeof text !== "string") return false;
  return new RegExp(`(^|[^0-9])${size}([^0-9]|$)`).test(text);
}

/** Whether a listing is in the buyer's size — only Clothing and Shoes have one. */
export function productInPickedSize(product: ProductWithStore, picks: ShoppingPicks): boolean {
  const applied = effectivePicks(picks);
  if (product.category === "Clothing" && applied.clothingSize) return productMatchesSize(product, applied.clothingSize);
  if (product.category === "Shoes" && applied.shoeSize) return productMatchesShoeSize(product, applied.shoeSize);
  return false;
}

/** A listing — or a reel's tagged item — in one of their categories (any, with none picked). */
export function productInPickedCategories(product: { category?: string | null }, picks: ShoppingPicks): boolean {
  return picks.categories.length === 0 || picks.categories.includes(product.category as ProductCategory);
}

/**
 * Picked for you's order: their categories in their size, then the rest of
 * their categories, then everything else — each group keeping its order.
 */
export function rankForPicks(products: ProductWithStore[], picks: ShoppingPicks): ProductWithStore[] {
  const rank = (product: ProductWithStore) =>
    productInPickedCategories(product, picks) ? (productInPickedSize(product, picks) ? 0 : 1) : 2;
  return products
    .map((product, index) => ({ product, index, rank: rank(product) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ product }) => product);
}

/** PostgREST quotes a value holding , . : ( ) so the logic tree still parses. */
const quoted = (value: string) => `"${value}"`;

/** A listing with no size typed might still fit, so it stays in. */
function sizeClause(category: ProductCategory, pattern: string, operator: "imatch" | "match") {
  return `and(category.eq.${quoted(category)},or(details->>size.is.null,details->>size.eq."",details->>size.${operator}.${quoted(pattern)}))`;
}

/**
 * The picks as one PostgREST `or` filter for products: their categories, with
 * Clothing and Shoes narrowed to their size (or no size given). null when the
 * picks narrow nothing.
 */
export function picksFilter(picks: ShoppingPicks): string | null {
  const applied = effectivePicks(picks);
  const categories = applied.categories.length ? applied.categories : SHOPPING_CATEGORIES;
  const clauses: string[] = [];
  const open: ProductCategory[] = [];

  for (const category of categories) {
    if (category === "Clothing" && applied.clothingSize) {
      clauses.push(sizeClause(category, `(^|[^a-z])${applied.clothingSize}([^a-z]|$)`, "imatch"));
    } else if (category === "Shoes" && applied.shoeSize) {
      clauses.push(sizeClause(category, `(^|[^0-9])${applied.shoeSize}([^0-9]|$)`, "match"));
    } else {
      open.push(category);
    }
  }

  if (clauses.length === 0 && applied.categories.length === 0) return null;
  if (open.length) clauses.push(`category.in.(${open.map(quoted).join(",")})`);
  return clauses.join(",");
}

/** Route params carrying the picks into Explore ("See all"). */
// A type, not an interface: route-param generics need an index-compatible shape.
export type PicksParams = {
  cats?: string;
  size?: string;
  shoe?: string;
};

export function picksToParams(picks: ShoppingPicks): PicksParams {
  const applied = effectivePicks(picks);
  return {
    ...(applied.categories.length ? { cats: applied.categories.join(",") } : {}),
    ...(applied.clothingSize ? { size: applied.clothingSize } : {}),
    ...(applied.shoeSize ? { shoe: applied.shoeSize } : {}),
  };
}

/** Explore's route params back into picks; null when they carry none. */
export function picksFromParams(params: PicksParams): ShoppingPicks | null {
  const picks = effectivePicks({
    categories: knownCategories((params.cats ?? "").split(",")),
    clothingSize: isClothingSize(params.size) ? params.size : null,
    shoeSize: isShoeSize(params.shoe) ? params.shoe : null,
  });
  return hasPicks(picks) ? picks : null;
}

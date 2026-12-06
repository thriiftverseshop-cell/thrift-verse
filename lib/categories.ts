import type { Category, Subcategory } from "@/lib/types/database";

/**
 * Sub-category rules (migration 071), shared by the listing forms, Explore and
 * product detail. Pure data, no React or Supabase.
 *
 * A category's `subcategories` is undefined until 071 is applied (the table
 * isn't there), and an array once it is — empty when the admin added none.
 */

type WithSubs = Pick<Category, "subcategories"> | null | undefined;

const byOrder = (a: Subcategory, b: Subcategory) => a.sort_order - b.sort_order || a.name.localeCompare(b.name);

/** The sub-categories a seller or buyer can pick: active ones, in admin order. */
export function activeSubcategories(category: WithSubs): Subcategory[] {
  return (category?.subcategories ?? []).filter((sub) => sub.is_active).sort(byOrder);
}

/** A seller's own suggestion still waiting for an admin (075). */
export function isPendingSubcategory(sub: Pick<Subcategory, "status"> | null | undefined): boolean {
  return sub?.status === "pending";
}

/**
 * The chips to offer: the active ones, then the seller's own suggestions
 * waiting for approval (075), plus the listing's current one if the admin has
 * since hidden it — so editing an old listing never drops it silently.
 */
export function subcategoryChoices(category: WithSubs, selectedId: string | null | undefined): Subcategory[] {
  const all = category?.subcategories ?? [];
  const active = activeSubcategories(category);
  const pending = all.filter((sub) => !sub.is_active && isPendingSubcategory(sub));
  const hidden = all.find((sub) => sub.id === selectedId && !sub.is_active && !isPendingSubcategory(sub));
  return hidden ? [...active, ...pending, hidden] : [...active, ...pending];
}

/**
 * The picked sub-category if it belongs to this category, else null. A new
 * category means a new list, so the old pick simply stops counting.
 */
export function validSubcategoryId(category: WithSubs, id: string | null | undefined): string | null {
  if (!id) return null;
  return (category?.subcategories ?? []).some((sub) => sub.id === id) ? id : null;
}

/**
 * Whether the listing must name a sub-category: only a NEW listing, and only
 * when its category has some to pick. Old listings may stay blank.
 */
export function subcategoryRequired(category: WithSubs, isNewListing: boolean): boolean {
  return isNewListing && activeSubcategories(category).length > 0;
}

/** The error to show under the chips, or undefined when the pick is fine. */
export function subcategoryProblem(
  category: WithSubs,
  id: string | null | undefined,
  isNewListing: boolean,
): string | undefined {
  if (!subcategoryRequired(category, isNewListing)) return undefined;
  return validSubcategoryId(category, id) ? undefined : "Pick a sub-category";
}

/**
 * The 071 columns to save with a listing. Nothing before 071 is applied —
 * PostgREST rejects unknown columns, and the database fills category_id from
 * the category name anyway.
 */
export function categoryColumns(
  category: Pick<Category, "id" | "subcategories"> | null | undefined,
  subcategoryId: string | null | undefined,
): { category_id?: string; subcategory_id?: string | null } {
  if (!category || !Array.isArray(category.subcategories)) return {};
  return { category_id: category.id, subcategory_id: validSubcategoryId(category, subcategoryId) };
}

/** A product's sub-category among the loaded categories, or null. */
export function findSubcategory(categories: Category[], id: string | null | undefined): Subcategory | null {
  if (!id) return null;
  for (const category of categories) {
    const sub = category.subcategories?.find((s) => s.id === id);
    if (sub) return sub;
  }
  return null;
}

/** "Clothing › Jackets & Coats", or just "Clothing". */
export function categoryPath(category: string, subcategory?: string | null): string {
  return subcategory ? `${category} › ${subcategory}` : category;
}

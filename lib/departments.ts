import type { Category, Department } from "@/lib/types/database";

/**
 * Department rules (migration 081): who a listing is for. Shared by the
 * listing forms, Explore and product detail. Pure data, no React or Supabase.
 *
 * A category's `has_department` is undefined until 081 is applied, and the
 * forms then send no department at all (PostgREST rejects unknown columns).
 */

type WithDepartment = Pick<Category, "has_department"> | null | undefined;

/** What a seller can pick, in order. */
export const DEPARTMENTS: { value: Department; label: string }[] = [
  { value: "women", label: "Women" },
  { value: "men", label: "Men" },
  { value: "kids", label: "Kids" },
  { value: "unisex", label: "Unisex" },
];

/** What a buyer narrows by. Unisex pieces show under Men and under Women. */
export type ShopDepartment = Exclude<Department, "unisex">;

export const SHOP_DEPARTMENTS: { value: ShopDepartment; label: string }[] = [
  { value: "women", label: "Women" },
  { value: "men", label: "Men" },
  { value: "kids", label: "Kids" },
];

/** The stored values a buyer's pick covers. */
export function departmentMatches(department: ShopDepartment): Department[] {
  return department === "kids" ? ["kids"] : [department, "unisex"];
}

/** Whether 081 is applied: any loaded category carries has_department. */
export function departmentsReady(categories: WithDepartment[]): boolean {
  return categories.some((category) => typeof category?.has_department === "boolean");
}

/** Whether listings in this category say who they're for. */
export function usesDepartment(category: WithDepartment): boolean {
  return category?.has_department === true;
}

/**
 * The error to show under the chips, or undefined when it's fine. Required
 * only on a NEW listing in a category that asks; old listings may stay blank.
 */
export function departmentProblem(
  category: WithDepartment,
  department: Department | null | undefined,
  isNewListing: boolean,
): string | undefined {
  if (!isNewListing || !usesDepartment(category)) return undefined;
  return department ? undefined : "Pick who it's for";
}

/**
 * The 081 column to save with a listing: the pick when the category asks for
 * one, null when it doesn't (moving a listing to Books clears it), nothing at
 * all before 081 is applied.
 */
export function departmentColumns(
  category: WithDepartment,
  department: Department | null | undefined,
): { department?: Department | null } {
  if (typeof category?.has_department !== "boolean") return {};
  return { department: usesDepartment(category) ? (department ?? null) : null };
}

/** "Women", "Men", "Kids", "Unisex"; null for none. */
export function departmentLabel(department: Department | null | undefined): string | null {
  return DEPARTMENTS.find((d) => d.value === department)?.label ?? null;
}

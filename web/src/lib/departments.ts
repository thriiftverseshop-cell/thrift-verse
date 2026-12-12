/**
 * Department helpers for /shop and the product page (app migration 081): who
 * a listing is for. Pure functions over the cached map from
 * actions/categories.ts; no imports so they're easy to test.
 */

export type Department = 'men' | 'women' | 'kids' | 'unisex';

/** What a shopper narrows by. Unisex pieces show under Men and under Women. */
export type ShopDepartment = Exclude<Department, 'unisex'>;

export const SHOP_DEPARTMENTS: { value: ShopDepartment; label: string }[] = [
  { value: 'women', label: 'Women' },
  { value: 'men', label: 'Men' },
  { value: 'kids', label: 'Kids' },
];

/** product id -> department, for live products that have one. */
export type ProductDepartmentMap = Record<string, Department>;

const LABELS: Record<Department, string> = {
  women: 'Women',
  men: 'Men',
  kids: 'Kids',
  unisex: 'Unisex',
};

/** "Women", "Men", "Kids", "Unisex"; null for none or an unknown value. */
export function departmentLabel(department: string | null | undefined): string | null {
  return department && department in LABELS ? LABELS[department as Department] : null;
}

/** The ?dept= value as a shop department, or null. */
export function parseShopDepartment(value: string | null | undefined): ShopDepartment | null {
  return SHOP_DEPARTMENTS.some((d) => d.value === value) ? (value as ShopDepartment) : null;
}

/** Whether a product with this department shows under the shopper's pick. */
export function departmentMatches(
  pick: ShopDepartment,
  department: Department | null | undefined
): boolean {
  return department === pick || (pick !== 'kids' && department === 'unisex');
}

/** Only the products for this department (all of them with none picked). */
export function inDepartment<P extends { id: string }>(
  products: P[],
  map: ProductDepartmentMap,
  pick: ShopDepartment | null | undefined
): P[] {
  if (!pick) return products;
  return products.filter((product) => departmentMatches(pick, map[product.id]));
}

/** How many of these products each shop department would show. */
export function countByDepartment(
  products: { id: string }[],
  map: ProductDepartmentMap
): Record<ShopDepartment, number> {
  const counts: Record<ShopDepartment, number> = { women: 0, men: 0, kids: 0 };
  for (const product of products) {
    for (const { value } of SHOP_DEPARTMENTS) {
      if (departmentMatches(value, map[product.id])) counts[value] += 1;
    }
  }
  return counts;
}

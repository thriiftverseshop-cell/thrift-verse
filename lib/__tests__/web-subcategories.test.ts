// The website's sub-category helpers (web/src/lib/subcategories.ts) have no
// test runner of their own; they're pure, so they're tested from here.
import {
  activeSubcategoriesOf,
  chipSubcategories,
  countBySubcategory,
  inSubcategory,
  subcategoryBySlug,
  type SubcategoryLike,
} from "../../web/src/lib/subcategories";

const sub = (id: string, category_id: string, sort_order: number, is_active = true): SubcategoryLike => ({
  id,
  category_id,
  name: id,
  slug: `${id}-slug`,
  sort_order,
  is_active,
});

const subs = [sub("shirts", "clothing", 2), sub("jackets", "clothing", 0), sub("hidden", "clothing", 1, false), sub("boots", "shoes", 0)];
const products = [{ id: "p1" }, { id: "p2" }, { id: "p3" }, { id: "p4" }];
const map = { p1: "jackets", p2: "jackets", p3: "shirts" };

describe("category page / shop chips", () => {
  it("offers a category's active sub-categories in admin order", () => {
    expect(activeSubcategoriesOf(subs, "clothing").map((s) => s.id)).toEqual(["jackets", "shirts"]);
    expect(activeSubcategoriesOf(subs, null)).toEqual([]);
    expect(activeSubcategoriesOf(subs, "books")).toEqual([]);
  });

  it("reads ?sub= by slug, ignoring junk and other categories' slugs", () => {
    const clothing = activeSubcategoriesOf(subs, "clothing");
    expect(subcategoryBySlug(clothing, "jackets-slug")?.id).toBe("jackets");
    expect(subcategoryBySlug(clothing, ["shirts-slug", "x"])?.id).toBe("shirts");
    expect(subcategoryBySlug(clothing, "boots-slug")).toBeNull();
    expect(subcategoryBySlug(clothing, "hidden-slug")).toBeNull();
    expect(subcategoryBySlug(clothing, undefined)).toBeNull();
  });

  it("filters the grid to the picked sub-category, or leaves it whole", () => {
    expect(inSubcategory(products, map, "jackets").map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(inSubcategory(products, map, null)).toBe(products);
    expect(inSubcategory(products, map, "boots")).toEqual([]);
  });

  it("counts stock per sub-category and shows only chips with stock (plus the picked one)", () => {
    const counts = countBySubcategory(products, map);
    expect(counts).toEqual({ jackets: 2, shirts: 1 });
    const clothing = activeSubcategoriesOf(subs, "clothing");
    expect(chipSubcategories(clothing, { jackets: 2 }, null).map((s) => s.id)).toEqual(["jackets"]);
    expect(chipSubcategories(clothing, { jackets: 2 }, "shirts").map((s) => s.id)).toEqual(["jackets", "shirts"]);
    expect(chipSubcategories(clothing, {}, null)).toEqual([]);
  });
});

import reducer, { fetchCategories, subcategoryAdded } from "@/store/categoriesSlice";
import type { Category, Subcategory } from "@/lib/types/database";

const sub = (id: string, extra: Partial<Subcategory> = {}): Subcategory => ({
  id,
  category_id: "c1",
  name: id,
  slug: id,
  icon: null,
  sort_order: 0,
  is_active: true,
  ...extra,
});

const loaded = (categories: Category[]) =>
  reducer(undefined, { type: fetchCategories.fulfilled.type, payload: categories });

describe("subcategoryAdded — a seller's suggestion shows on their form at once (075)", () => {
  const clothing = { id: "c1", name: "Clothing", subcategories: [sub("shirts")] } as Category;

  it("adds a new pending sub-category to its category", () => {
    const pending = sub("hoodies", { is_active: false, status: "pending" });
    const state = reducer(loaded([clothing]), subcategoryAdded(pending));
    expect(state.categories[0].subcategories?.map((s) => s.id)).toEqual(["shirts", "hoodies"]);
  });

  it("keeps the real row when the name matched an existing one", () => {
    const state = reducer(loaded([clothing]), subcategoryAdded(sub("shirts", { slug: "", sort_order: 999 })));
    expect(state.categories[0].subcategories).toEqual([sub("shirts")]);
  });

  it("does nothing before 071 / for an unknown category", () => {
    const before = { id: "c1", name: "Clothing" } as Category;
    expect(reducer(loaded([before]), subcategoryAdded(sub("x"))).categories[0].subcategories).toBeUndefined();
    expect(reducer(loaded([clothing]), subcategoryAdded(sub("x", { category_id: "c9" }))).categories[0].subcategories).toHaveLength(1);
  });
});

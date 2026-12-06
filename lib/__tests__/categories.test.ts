import {
  activeSubcategories,
  categoryColumns,
  categoryPath,
  findSubcategory,
  subcategoryChoices,
  subcategoryProblem,
  subcategoryRequired,
  validSubcategoryId,
} from "@/lib/categories";
import type { Category, Subcategory } from "@/lib/types/database";

const sub = (id: string, category_id: string, sort_order: number, is_active = true, name = id): Subcategory => ({
  id,
  category_id,
  name,
  slug: id,
  icon: null,
  sort_order,
  is_active,
});

const clothing = {
  id: "c1",
  name: "Clothing",
  subcategories: [
    sub("shirts", "c1", 2),
    sub("jackets", "c1", 0, true, "Jackets & Coats"),
    sub("old", "c1", 1, false),
    sub("kurta", "c1", 1),
  ],
} as Category;
const books = { id: "c2", name: "Books", subcategories: [] as Subcategory[] } as Category;
// Before 071 is applied the app has no sub-category list at all.
const beforeMigration = { id: "c3", name: "Bags" } as Category;

describe("activeSubcategories — what a picker offers", () => {
  it("drops hidden ones and keeps the admin order", () => {
    expect(activeSubcategories(clothing).map((s) => s.id)).toEqual(["jackets", "kurta", "shirts"]);
  });

  it("is empty with no category, none added, or before 071", () => {
    expect(activeSubcategories(undefined)).toEqual([]);
    expect(activeSubcategories(books)).toEqual([]);
    expect(activeSubcategories(beforeMigration)).toEqual([]);
  });
});

describe("subcategoryChoices — editing an old listing", () => {
  it("keeps the listing's own sub-category even after the admin hid it", () => {
    expect(subcategoryChoices(clothing, "old").map((s) => s.id)).toEqual(["jackets", "kurta", "shirts", "old"]);
  });

  it("is just the active ones otherwise", () => {
    expect(subcategoryChoices(clothing, "jackets").map((s) => s.id)).toEqual(["jackets", "kurta", "shirts"]);
    expect(subcategoryChoices(clothing, null)).toHaveLength(3);
  });
});

describe("validSubcategoryId — a pick only counts under its own category", () => {
  it("keeps a pick from this category", () => {
    expect(validSubcategoryId(clothing, "kurta")).toBe("kurta");
    expect(validSubcategoryId(clothing, "old")).toBe("old");
  });

  it("drops a pick from another category, or nothing picked", () => {
    expect(validSubcategoryId(books, "kurta")).toBeNull();
    expect(validSubcategoryId(clothing, "boots")).toBeNull();
    expect(validSubcategoryId(clothing, null)).toBeNull();
    expect(validSubcategoryId(undefined, "kurta")).toBeNull();
  });
});

describe("subcategoryRequired — new listings, when there's something to pick", () => {
  it("is required for a new listing in a category with sub-categories", () => {
    expect(subcategoryRequired(clothing, true)).toBe(true);
    expect(subcategoryProblem(clothing, null, true)).toBe("Pick a sub-category");
    expect(subcategoryProblem(clothing, "kurta", true)).toBeUndefined();
  });

  it("is optional when editing an old listing", () => {
    expect(subcategoryRequired(clothing, false)).toBe(false);
    expect(subcategoryProblem(clothing, null, false)).toBeUndefined();
  });

  it("never blocks a category with none, or before 071", () => {
    expect(subcategoryProblem(books, null, true)).toBeUndefined();
    expect(subcategoryProblem(beforeMigration, null, true)).toBeUndefined();
    expect(subcategoryProblem(undefined, null, true)).toBeUndefined();
  });

  it("a hidden-only category isn't required (nothing to pick)", () => {
    const hiddenOnly = { id: "c4", subcategories: [sub("x", "c4", 0, false)] } as Category;
    expect(subcategoryRequired(hiddenOnly, true)).toBe(false);
  });

  it("a pick left over from another category still counts as missing", () => {
    expect(subcategoryProblem(clothing, "boots", true)).toBe("Pick a sub-category");
  });
});

describe("categoryColumns — what the listing saves", () => {
  it("sends the category id and a valid sub-category", () => {
    expect(categoryColumns(clothing, "kurta")).toEqual({ category_id: "c1", subcategory_id: "kurta" });
    expect(categoryColumns(clothing, "boots")).toEqual({ category_id: "c1", subcategory_id: null });
    expect(categoryColumns(books, null)).toEqual({ category_id: "c2", subcategory_id: null });
  });

  it("sends nothing before 071 (PostgREST would reject the columns) or with no category", () => {
    expect(categoryColumns(beforeMigration, "kurta")).toEqual({});
    expect(categoryColumns(undefined, "kurta")).toEqual({});
  });
});

describe("product detail — Category › Sub-category", () => {
  it("finds the sub-category across categories, hidden ones too", () => {
    expect(findSubcategory([books, clothing], "jackets")?.name).toBe("Jackets & Coats");
    expect(findSubcategory([books, clothing], "old")?.name).toBe("old");
    expect(findSubcategory([books, clothing], "nope")).toBeNull();
    expect(findSubcategory([beforeMigration], "jackets")).toBeNull();
    expect(findSubcategory([clothing], null)).toBeNull();
  });

  it("reads Category › Sub-category, or just the category", () => {
    expect(categoryPath("Clothing", "Jackets & Coats")).toBe("Clothing › Jackets & Coats");
    expect(categoryPath("Clothing", null)).toBe("Clothing");
    expect(categoryPath("Clothing")).toBe("Clothing");
  });
});

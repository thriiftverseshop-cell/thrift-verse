import {
  authenticityLine,
  authenticityProblem,
  brandChips,
  brandChoiceOf,
  brandColumns,
  brandDisplay,
  brandProblem,
  brandRequired,
  brandsReady,
  cardBrandName,
  cleanName,
  mergeBrandResults,
  originalAnswerOf,
  suggestionProblem,
  TOP_BRANDS,
  type BrandCount,
} from "@/lib/brands";
import { subcategoryChoices, validSubcategoryId } from "@/lib/categories";
import type { Brand, Category, Subcategory } from "@/lib/types/database";

// Before 075 the category row has no brand_required column at all.
const before075 = { id: "c0", name: "Clothing" } as Category;
const clothing = { id: "c1", name: "Clothing", brand_required: true } as Category;
const books = { id: "c2", name: "Books", brand_required: false } as Category;

const nike = { kind: "brand", id: "b1", name: "Nike" } as const;

describe("brandsReady / brandRequired — when the form asks for a brand", () => {
  it("is off until 075 adds the column", () => {
    expect(brandsReady(before075)).toBe(false);
    expect(brandsReady(undefined)).toBe(false);
    expect(brandsReady(books)).toBe(true);
    expect(brandRequired(before075, true)).toBe(false);
  });

  it("is required only for a new listing in a marked category", () => {
    expect(brandRequired(clothing, true)).toBe(true);
    expect(brandRequired(clothing, false)).toBe(false);
    expect(brandRequired(books, true)).toBe(false);
  });
});

describe("brandProblem / authenticityProblem — the messages under the fields", () => {
  it("asks for a brand or Unbranded when required", () => {
    expect(brandProblem(clothing, null, true)).toBe("Pick a brand, or Unbranded / Local");
    expect(brandProblem(clothing, { kind: "unbranded" }, true)).toBeUndefined();
    expect(brandProblem(clothing, nike, true)).toBeUndefined();
    expect(brandProblem(books, null, true)).toBeUndefined();
    expect(brandProblem(clothing, null, false)).toBeUndefined();
    expect(brandProblem(before075, null, true)).toBeUndefined();
  });

  it("asks if it's original only once a real brand is picked", () => {
    expect(authenticityProblem(clothing, nike, null)).toBe("Say if it's original");
    expect(authenticityProblem(clothing, nike, "not_sure")).toBeUndefined();
    expect(authenticityProblem(clothing, { kind: "unbranded" }, null)).toBeUndefined();
    expect(authenticityProblem(clothing, null, null)).toBeUndefined();
    expect(authenticityProblem(before075, nike, null)).toBeUndefined();
  });
});

describe("brandColumns — what a save sends", () => {
  it("sends nothing before 075, so old databases accept the insert", () => {
    expect(brandColumns(before075, nike, "original")).toEqual({});
    expect(brandColumns(undefined, null, null)).toEqual({});
  });

  it("sends the brand id and answer, never brand_name", () => {
    expect(brandColumns(clothing, nike, "original")).toEqual({ brand_id: "b1", authenticity: "original" });
    expect(brandColumns(clothing, nike, null)).toEqual({ brand_id: "b1", authenticity: "not_sure" });
    expect(brandColumns(clothing, nike, "original")).not.toHaveProperty("brand_name");
  });

  it("Unbranded clears the brand; nothing picked clears both", () => {
    expect(brandColumns(books, { kind: "unbranded" }, "original")).toEqual({ brand_id: null, authenticity: "unbranded" });
    expect(brandColumns(books, null, "original")).toEqual({ brand_id: null, authenticity: null });
  });
});

describe("brandChoiceOf / originalAnswerOf — editing a saved listing", () => {
  it("reads the saved brand and answer back", () => {
    expect(brandChoiceOf({ brand_id: "b1", brand_name: "Nike", authenticity: "original" })).toEqual(nike);
    expect(originalAnswerOf({ authenticity: "original" })).toBe("original");
    expect(brandChoiceOf({ brand_id: null, authenticity: "unbranded" })).toEqual({ kind: "unbranded" });
    expect(originalAnswerOf({ authenticity: "unbranded" })).toBeNull();
    expect(brandChoiceOf({})).toBeNull();
    expect(brandChoiceOf(null)).toBeNull();
  });
});

describe("brandDisplay / cardBrandName / authenticityLine — what buyers see", () => {
  it("prefers the brand's name", () => {
    expect(brandDisplay({ brand_name: "Nike", details: { brand: "nike" } })).toEqual({ name: "Nike", fromKey: null });
  });

  it("falls back to the old typed answers, in order", () => {
    expect(brandDisplay({ details: { brand: "  Adidas " } })).toEqual({ name: "Adidas", fromKey: "brand" });
    expect(brandDisplay({ details: { brand: "", brand_model: "Apple iPhone 12" } })).toEqual({
      name: "Apple iPhone 12",
      fromKey: "brand_model",
    });
    expect(brandDisplay({ details: { toy_name_brand: "Lego City" } })?.fromKey).toBe("toy_name_brand");
    expect(brandDisplay({ details: { product_name_brand: "Nivea cream" } })?.fromKey).toBe("product_name_brand");
    expect(brandDisplay({ details: { brand_type: "Yonex racket" } })?.fromKey).toBe("brand_type");
    expect(brandDisplay({ details: { size: "M" } })).toBeNull();
    expect(brandDisplay(null)).toBeNull();
  });

  it("says Unbranded / Local for an unbranded listing", () => {
    expect(brandDisplay({ authenticity: "unbranded", details: {} })).toEqual({ name: "Unbranded / Local", fromKey: null });
  });

  it("a card shows a brand name, never a model name", () => {
    expect(cardBrandName({ brand_name: "Nike" })).toBe("Nike");
    expect(cardBrandName({ details: { brand: "Zara" } })).toBe("Zara");
    expect(cardBrandName({ details: { brand_model: "Apple iPhone 12" } })).toBeNull();
  });

  it("words the answer for buyers, with nothing about copies", () => {
    expect(authenticityLine({ authenticity: "original" })).toBe("Original");
    expect(authenticityLine({ authenticity: "not_sure" })).toBe("Seller isn't sure it's original");
    expect(authenticityLine({ authenticity: "unbranded" })).toBeNull();
    expect(authenticityLine({ authenticity: null })).toBeNull();
  });
});

describe("cleanName / suggestionProblem — typed names", () => {
  it("collapses spaces", () => {
    expect(cleanName("  Gold   Star ")).toBe("Gold Star");
  });

  it("applies the database's limits", () => {
    expect(suggestionProblem("N", "brand")).toBe("Type the brand name");
    expect(suggestionProblem(" ", "subcategory")).toBe("Type the sub-category name");
    expect(suggestionProblem("A".repeat(41), "brand")).toBe("Keep it under 40 letters");
    expect(suggestionProblem("A".repeat(31), "subcategory")).toBe("Keep it under 30 letters");
    expect(suggestionProblem("Nike!", "brand")).toBe("Use letters, numbers, spaces and & ' . - + only");
    expect(suggestionProblem("Marks & Spencer", "brand")).toBeUndefined();
    expect(suggestionProblem("Levi's 501", "brand")).toBeUndefined();
    expect(suggestionProblem("A".repeat(40), "brand")).toBeUndefined();
  });
});

const brand = (id: string, name: string): Brand => ({ id, name, slug: id });

describe("mergeBrandResults — the list while typing", () => {
  const own = [brand("nike", "Nike"), brand("puma", "Puma"), brand("nb", "New Balance")];

  it("shows the sub-category's own brands with no search", () => {
    expect(mergeBrandResults(own, " ", [brand("x", "X")])).toEqual(own);
  });

  it("puts matching own brands first, then other matches, no repeats", () => {
    const merged = mergeBrandResults(own, "n", [brand("nike", "Nike"), brand("nivea", "Nivea")]);
    expect(merged.map((b) => b.id)).toEqual(["nike", "nb", "nivea"]);
  });
});

describe("brandChips — the Explore row", () => {
  const counts: BrandCount[] = Array.from({ length: TOP_BRANDS + 3 }, (_, i) => ({
    ...brand(`b${i}`, `Brand ${i}`),
    count: 100 - i,
  }));

  it("shows the top brands", () => {
    expect(brandChips(counts, null)).toHaveLength(TOP_BRANDS);
    expect(brandChips(counts, "b0")).toHaveLength(TOP_BRANDS);
  });

  it("keeps a picked brand from further down in view", () => {
    const chips = brandChips(counts, `b${TOP_BRANDS + 1}`);
    expect(chips[0].id).toBe(`b${TOP_BRANDS + 1}`);
    expect(chips).toHaveLength(TOP_BRANDS + 1);
  });
});

describe("subcategoryChoices — a seller's own suggestions (075)", () => {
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
  const withPending = {
    id: "c1",
    subcategories: [sub("shirts"), sub("hoodies", { is_active: false, status: "pending" }), sub("old", { is_active: false })],
  } as Category;

  it("offers pending suggestions but not other hidden ones", () => {
    expect(subcategoryChoices(withPending, null).map((s) => s.id)).toEqual(["shirts", "hoodies"]);
    expect(subcategoryChoices(withPending, "old").map((s) => s.id)).toEqual(["shirts", "hoodies", "old"]);
  });

  it("a pending suggestion counts as a valid pick", () => {
    expect(validSubcategoryId(withPending, "hoodies")).toBe("hoodies");
  });
});

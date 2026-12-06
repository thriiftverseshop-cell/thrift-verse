// The website's brand helpers (web/src/lib/brands.ts) have no test runner of
// their own; they're pure, so they're tested from here.
import {
  authenticityLabel,
  brandBySlug,
  brandMatchesSearch,
  brandSlug,
  chipBrands,
  countByBrand,
  inBrand,
  legacyBrandKey,
  productBrandName,
  splitTopBrands,
  TOP_BRAND_COUNT,
  type BrandLike,
} from "../../web/src/lib/brands";

const brand = (id: string, name = id): BrandLike => ({ id, name, slug: `${id}-slug` });

const brands = [brand("nike", "Nike"), brand("adidas", "Adidas"), brand("zara", "Zara"), brand("puma", "Puma")];
const products = [
  { id: "p1", brand_id: "nike" },
  { id: "p2", brand_id: "nike" },
  { id: "p3", brand_id: "zara" },
  { id: "p4", brand_id: null },
  { id: "p5" },
  { id: "p6", brand_id: "pending-brand" },
];

describe("brand display", () => {
  it("prefers the picked brand's name over old free-text answers", () => {
    expect(productBrandName({ brand_name: "Nike", details: { brand: "nkie" } })).toBe("Nike");
    expect(productBrandName({ brand_name: "  ", details: { brand: "Levi's" } })).toBe("Levi's");
    expect(productBrandName({ details: { brand: " Zara " } })).toBe("Zara");
    expect(productBrandName({})).toBeNull();
    expect(productBrandName({ brand_name: null, details: null })).toBeNull();
  });

  it("falls back to the older brand questions on the product page only", () => {
    const old = { details: { brand_model: "Apple iPhone 12", size: "M" } };
    expect(productBrandName(old)).toBe("Apple iPhone 12");
    expect(legacyBrandKey(old)).toBe("brand_model");
    // Cards and the cart read only details.brand.
    expect(productBrandName(old, { legacyKeys: false })).toBeNull();
    expect(productBrandName({ details: { toy_name_brand: "Lego City" } })).toBe("Lego City");
    expect(productBrandName({ details: { product_name_brand: "Nivea Cream" } })).toBe("Nivea Cream");
    expect(productBrandName({ details: { brand_type: "Bosch Drill" } })).toBe("Bosch Drill");
    // details.brand wins over the rest; no key once a brand is picked.
    expect(legacyBrandKey({ details: { brand_model: "X", brand: "Y" } })).toBe("brand");
    expect(legacyBrandKey({ brand_name: "Nike", details: { brand: "Nike" } })).toBeNull();
    expect(legacyBrandKey({ details: { brand: "" } })).toBeNull();
  });

  it("words authenticity plainly and never mentions copies", () => {
    expect(authenticityLabel("original")).toBe("Original");
    expect(authenticityLabel("unbranded")).toBe("Unbranded / Local");
    expect(authenticityLabel("not_sure")).toBe("Seller isn't sure it's original");
    expect(authenticityLabel(null)).toBeNull();
    expect(authenticityLabel(undefined)).toBeNull();
    expect(authenticityLabel("first_copy")).toBeNull();
  });

  it("slugs a name the way the database does", () => {
    expect(brandSlug("Levi's")).toBe("levi-s");
    expect(brandSlug("  H&M  ")).toBe("h-m");
    expect(brandSlug("Marks & Spencer")).toBe("marks-spencer");
    expect(brandSlug("--Nike--")).toBe("nike");
  });
});

describe("brand pills and ?brand=", () => {
  it("reads ?brand= by slug, ignoring junk", () => {
    expect(brandBySlug(brands, "nike-slug")?.id).toBe("nike");
    expect(brandBySlug(brands, ["zara-slug", "x"])?.id).toBe("zara");
    expect(brandBySlug(brands, "nope")).toBeNull();
    expect(brandBySlug(brands, "")).toBeNull();
    expect(brandBySlug(brands, undefined)).toBeNull();
    expect(brandBySlug([], "nike-slug")).toBeNull();
  });

  it("filters to the picked brand, or leaves the list whole", () => {
    expect(inBrand(products, "nike").map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(inBrand(products, null)).toBe(products);
    expect(inBrand(products, "puma")).toEqual([]);
  });

  it("counts stock per brand and shows approved brands with stock, most first", () => {
    const counts = countByBrand(products);
    expect(counts).toEqual({ nike: 2, zara: 1, "pending-brand": 1 });
    // A brand waiting for approval isn't in the list, so it gets no pill.
    expect(chipBrands(brands, counts, null).map((b) => b.id)).toEqual(["nike", "zara"]);
    // The picked one stays even with no stock here.
    expect(chipBrands(brands, counts, "puma").map((b) => b.id)).toEqual(["nike", "zara", "puma"]);
    expect(chipBrands(brands, {}, null)).toEqual([]);
    // Ties go A-Z.
    expect(chipBrands(brands, { zara: 1, adidas: 1 }, null).map((b) => b.id)).toEqual(["adidas", "zara"]);
  });

  it("shows the top 12, the rest behind More, keeping the picked one up top", () => {
    const many = Array.from({ length: 15 }, (_, i) => brand(`b${i}`));
    expect(TOP_BRAND_COUNT).toBe(12);
    const plain = splitTopBrands(many, null);
    expect(plain.top).toHaveLength(12);
    expect(plain.more.map((b) => b.id)).toEqual(["b12", "b13", "b14"]);

    const picked = splitTopBrands(many, "b14");
    expect(picked.top).toHaveLength(12);
    expect(picked.top[11].id).toBe("b14");
    expect(picked.more.map((b) => b.id)).toEqual(["b11", "b12", "b13"]);

    expect(splitTopBrands(many.slice(0, 3), "b1")).toEqual({ top: many.slice(0, 3), more: [] });
    expect(splitTopBrands(many, "b2", 5).top.map((b) => b.id)).toEqual(["b0", "b1", "b2", "b3", "b4"]);
  });

  it("matches a search against the picked brand's name", () => {
    expect(brandMatchesSearch({ brand_name: "Nike" }, "nik")).toBe(true);
    expect(brandMatchesSearch({ brand_name: "Nike" }, " NIKE ")).toBe(true);
    expect(brandMatchesSearch({ brand_name: "Nike" }, "zara")).toBe(false);
    expect(brandMatchesSearch({ brand_name: "Nike" }, "  ")).toBe(false);
    expect(brandMatchesSearch({}, "nike")).toBe(false);
  });
});

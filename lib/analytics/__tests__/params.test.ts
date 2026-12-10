import { cleanParams, normalizeSearchTerm, productParams, REDACTED_TERM, secondsSince } from "../params";

describe("cleanParams", () => {
  it("drops empty values and keeps numbers, including zero", () => {
    expect(cleanParams({ a: undefined, b: null, c: "", d: "  ", e: 0, f: "x" })).toEqual({ e: 0, f: "x" });
  });

  it("trims strings and cuts them at 100 characters", () => {
    const out = cleanParams({ long: ` ${"a".repeat(150)} ` });
    expect(out.long).toBe("a".repeat(100));
  });

  it("turns booleans into text and lists into a comma-separated string", () => {
    expect(cleanParams({ yes: true, no: false, ids: ["a", "", null, "b"] })).toEqual({
      yes: "true",
      no: "false",
      ids: "a,b",
    });
  });

  it("drops numbers that aren't finite", () => {
    expect(cleanParams({ nan: Number.NaN, inf: Infinity })).toEqual({});
  });

  it("keeps at most 25 parameters, the first ones given", () => {
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`p${i}`, i]));
    const out = cleanParams(many);
    expect(Object.keys(out)).toHaveLength(25);
    expect(out.p0).toBe(0);
    expect(out.p25).toBeUndefined();
  });

  it("shortens parameter names to 40 characters", () => {
    expect(Object.keys(cleanParams({ ["k".repeat(50)]: 1 }))[0]).toHaveLength(40);
  });
});

describe("normalizeSearchTerm", () => {
  it("lower-cases, trims and collapses spaces", () => {
    expect(normalizeSearchTerm("  Nike   Air  JORDAN ")).toBe("nike air jordan");
  });

  it("returns null for nothing typed", () => {
    expect(normalizeSearchTerm("   ")).toBeNull();
    expect(normalizeSearchTerm(undefined)).toBeNull();
  });

  it("redacts what looks like an email address", () => {
    expect(normalizeSearchTerm("someone@example.com")).toBe(REDACTED_TERM);
  });

  it("redacts what looks like a phone number, but keeps sizes and prices", () => {
    expect(normalizeSearchTerm("98412 34567")).toBe(REDACTED_TERM);
    expect(normalizeSearchTerm("+977-9841234567")).toBe(REDACTED_TERM);
    expect(normalizeSearchTerm("levis 501 size 32")).toBe("levis 501 size 32");
  });

  it("cuts long searches at 100 characters", () => {
    expect(normalizeSearchTerm("x".repeat(140))).toHaveLength(100);
  });
});

describe("productParams", () => {
  it("maps a listing to the fields the doc asks for", () => {
    expect(
      productParams({
        id: "p1",
        title: "Denim jacket",
        category: "Clothing",
        subcategory_name: "Jackets",
        brand_name: "Levi's",
        brand_id: "b1",
        store_id: "s1",
        price: 2500,
      }),
    ).toEqual({
      item_id: "p1",
      item_name: "Denim jacket",
      category: "Clothing",
      sub_category: "Jackets",
      brand: "Levi's",
      brand_id: "b1",
      seller_id: "s1",
      price: 2500,
    });
  });

  it("is empty without a product, and leaves missing fields out", () => {
    expect(productParams(null)).toEqual({});
    expect(cleanParams(productParams({ id: "p1", brand_name: null }))).toEqual({ item_id: "p1" });
  });
});

describe("secondsSince", () => {
  it("rounds to whole seconds", () => {
    expect(secondsSince(1_000, 62_400)).toBe(61);
  });

  it("is undefined when the start is unknown or in the future", () => {
    expect(secondsSince(null, 5_000)).toBeUndefined();
    expect(secondsSince(9_000, 5_000)).toBeUndefined();
  });
});

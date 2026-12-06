import {
  effectivePicks,
  hasPicks,
  NO_PICKS,
  parsePreferences,
  picksChips,
  picksFilter,
  picksFromParams,
  picksKey,
  picksLabels,
  picksShortLabel,
  picksToParams,
  productMatchesShoeSize,
  rankForPicks,
  type ShoppingPicks,
} from "../shopping-preferences";
import type { ProductWithStore } from "../types/database";

const listing = (id: string, category: string, size?: string) =>
  ({ id, category, details: size === undefined ? null : { size } }) as unknown as ProductWithStore;

const picks = (overrides: Partial<ShoppingPicks>): ShoppingPicks => ({
  categories: [],
  clothingSize: null,
  shoeSize: null,
  ...overrides,
});

describe("parsePreferences — whatever the profile or device holds", () => {
  it("reads a saved set", () => {
    expect(
      parsePreferences({ categories: ["Bags", "Clothing"], clothingSize: "M", shoeSize: "40", answeredAt: "2026-09-27" }),
    ).toEqual({ categories: ["Clothing", "Bags"], clothingSize: "M", shoeSize: "40", answeredAt: "2026-09-27" });
  });

  it("drops unknown categories and sizes instead of failing", () => {
    expect(parsePreferences({ categories: ["Hats", "Shoes"], clothingSize: "XXXL", shoeSize: 40 })).toEqual({
      ...NO_PICKS,
      categories: ["Shoes"],
    });
    expect(parsePreferences(null)).toEqual(NO_PICKS);
    expect(parsePreferences("junk")).toEqual(NO_PICKS);
  });

  it("moves picks saved under a retired category name to its new home", () => {
    expect(parsePreferences({ categories: ["Jewelry", "Accessories", "Home & Decor", "Sports"] }).categories).toEqual([
      "Accessories & Jewelry",
      "Sports",
      "Home & Garden",
    ]);
  });
});

describe("effectivePicks — a size only counts while its category does", () => {
  it("drops the shoe size once Shoes is un-picked", () => {
    expect(effectivePicks(picks({ categories: ["Clothing"], clothingSize: "M", shoeSize: "40" }))).toEqual(
      picks({ categories: ["Clothing"], clothingSize: "M" }),
    );
  });

  it("keeps sizes when no category is picked (a size-only buyer)", () => {
    expect(hasPicks(picks({ clothingSize: "S" }))).toBe(true);
    expect(hasPicks(picks({}))).toBe(false);
    expect(hasPicks(picks({ categories: ["Bags"], shoeSize: "40" }))).toBe(true);
  });
});

describe("labels and chips", () => {
  const all = picks({ categories: ["Clothing", "Shoes", "Bags"], clothingSize: "M", shoeSize: "40" });

  it("reads categories, then sizes", () => {
    expect(picksLabels(all)).toEqual(["Clothing", "Shoes", "Bags", "Size M", "EU 40"]);
  });

  it("removing a category chip also drops the size it carried", () => {
    const shoes = picksChips(all).find((chip) => chip.label === "Shoes");
    expect(shoes?.without).toEqual(picks({ categories: ["Clothing", "Bags"], clothingSize: "M" }));
  });

  it("removing a size chip keeps the category", () => {
    const size = picksChips(all).find((chip) => chip.label === "Size M");
    expect(size?.without).toEqual(picks({ categories: ["Clothing", "Shoes", "Bags"], shoeSize: "40" }));
  });

  it("keys on content, not identity", () => {
    expect(picksKey({ ...all })).toBe(picksKey(all));
    expect(picksKey(picks({}))).toBeNull();
  });
});

describe("picksShortLabel — after \"Picked for you ·\" on Home", () => {
  it("names one category, counts several, then sizes", () => {
    expect(picksShortLabel(picks({ categories: ["Clothing"], clothingSize: "M" }))).toBe("Clothing · M");
    expect(picksShortLabel(picks({ categories: ["Clothing", "Shoes", "Bags"], clothingSize: "M", shoeSize: "40" }))).toBe(
      "3 picks · M · EU 40",
    );
    expect(picksShortLabel(picks({ clothingSize: "S" }))).toBe("S");
  });

  it("is null with nothing picked", () => {
    expect(picksShortLabel(picks({}))).toBeNull();
  });
});

describe("picksFilter — the PostgREST filter behind See all", () => {
  it("narrows Clothing and Shoes to the size (or no size given) and keeps the rest whole", () => {
    expect(picksFilter(picks({ categories: ["Clothing", "Shoes", "Bags"], clothingSize: "M", shoeSize: "40" }))).toBe(
      'and(category.eq."Clothing",or(details->>size.is.null,details->>size.eq."",details->>size.imatch."(^|[^a-z])M([^a-z]|$)")),' +
        'and(category.eq."Shoes",or(details->>size.is.null,details->>size.eq."",details->>size.match."(^|[^0-9])40([^0-9]|$)")),' +
        'category.in.("Bags")',
    );
  });

  it("is a plain category list without sizes", () => {
    expect(picksFilter(picks({ categories: ["Bags", "Home & Garden"] }))).toBe('category.in.("Bags","Home & Garden")');
  });

  it("with only a size, keeps every other category open", () => {
    const filter = picksFilter(picks({ clothingSize: "S" })) ?? "";
    expect(filter.startsWith('and(category.eq."Clothing"')).toBe(true);
    expect(filter).toContain('"Shoes"');
    expect(filter).toContain('"Other"');
  });

  it("is null when nothing is picked", () => {
    expect(picksFilter(picks({}))).toBeNull();
  });
});

describe("shoe sizes are whole numbers", () => {
  it("matches the number however it's written, never inside another", () => {
    expect(productMatchesShoeSize(listing("a", "Shoes", "EU 40"), "40")).toBe(true);
    expect(productMatchesShoeSize(listing("b", "Shoes", "40.5"), "40")).toBe(true);
    expect(productMatchesShoeSize(listing("c", "Shoes", "140"), "40")).toBe(false);
    expect(productMatchesShoeSize(listing("d", "Shoes"), "40")).toBe(false);
  });
});

describe("rankForPicks — Picked for you's order", () => {
  it("puts their categories in size first, then their categories, then the rest, each in order", () => {
    const list = [
      listing("book", "Books"),
      listing("tee-l", "Clothing", "L"),
      listing("tee-m", "Clothing", "M"),
      listing("bag", "Bags"),
      listing("shoe-40", "Shoes", "40"),
    ];
    const ranked = rankForPicks(list, picks({ categories: ["Clothing", "Bags"], clothingSize: "M", shoeSize: "40" }));
    expect(ranked.map((p) => p.id)).toEqual(["tee-m", "tee-l", "bag", "book", "shoe-40"]);
  });
});

describe("route params — Home to Explore", () => {
  it("round-trips", () => {
    const all = picks({ categories: ["Clothing", "Home & Garden"], clothingSize: "XL" });
    expect(picksToParams(all)).toEqual({ cats: "Clothing,Home & Garden", size: "XL" });
    expect(picksFromParams(picksToParams(all))).toEqual(all);
  });

  it("ignores junk and returns null with nothing usable", () => {
    expect(picksFromParams({ cats: "Hats", size: "huge" })).toBeNull();
    expect(picksFromParams({})).toBeNull();
  });
});

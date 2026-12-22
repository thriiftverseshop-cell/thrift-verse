// The website's Explore search (web/src/utils/exploreHelpers.ts) has no test
// runner of its own; it's pure, so it's tested from here. Its "@/lib/brands"
// is the website's, not the app's.
import { filterProductsBySearch, searchWords } from "../../web/src/utils/exploreHelpers";

jest.mock("@/lib/brands", () => jest.requireActual("../../web/src/lib/brands"));

const product = (title: string, extra: Record<string, unknown> = {}) =>
  ({
    title,
    description: null,
    category: "Clothing",
    store: { name: "Kathmandu Closet", store_username: "ktm" },
    ...extra,
  }) as unknown as Parameters<typeof filterProductsBySearch>[0][number];

const products = [
  product("green tshirt"),
  product("t-shirt green"),
  product("tshirt green"),
  product("tshirts green"),
  product("Formal shirt", { brand_name: "Nike" }),
  product("Blue jeans", { description: "slim fit" }),
];

const titles = (query: string) => filterProductsBySearch(products, query).map((p) => p.title);
const TSHIRTS = ["green tshirt", "t-shirt green", "tshirt green", "tshirts green"];

describe("website searchWords", () => {
  it("follows the app's rules", () => {
    expect(searchWords("T-Shirt")).toEqual(["tshirt"]);
    expect(searchWords("t shirt")).toEqual(["tshirt"]);
    expect(searchWords("Green tshirts")).toEqual(["green", "tshirt"]);
    expect(searchWords("dress")).toEqual(["dress"]);
    expect(searchWords("टी-शर्ट")).toEqual(["टीशर्ट"]);
  });
});

describe("website filterProductsBySearch", () => {
  it("finds every t-shirt however it is typed", () => {
    for (const query of ["tshirt", "T-Shirt", "t shirt", "tshirts", "green tshirt", "tshirt green"]) {
      expect(titles(query)).toEqual(TSHIRTS);
    }
  });

  it("looks in the brand, description and store too", () => {
    expect(titles("nike")).toEqual(["Formal shirt"]);
    expect(titles("slim jeans")).toEqual(["Blue jeans"]);
    expect(titles("ktm jeans")).toEqual(["Blue jeans"]);
  });

  it("needs every word", () => {
    expect(titles("green jeans")).toEqual([]);
  });

  it("keeps everything for an empty search", () => {
    expect(titles("  ")).toHaveLength(products.length);
  });
});

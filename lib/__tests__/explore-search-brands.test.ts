/**
 * Explore search: the brand filter (075), and text search by words over
 * search_text (089) — falling back to the older whole-text search, with or
 * without brand_name, on a database that hasn't got there yet.
 */
import { DEFAULT_FILTERS } from "@/lib/explore-filters";
import { countProducts, resetTextSearchForTests, searchProducts, searchWords, textFilter } from "@/lib/explore-search";
import { supabase } from "@/lib/supabase";
import type { SupabaseMock } from "@/test-utils/supabase-mock";

jest.mock("@/lib/supabase", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use imports
  const { makeSupabase } = require("@/test-utils/supabase-mock");
  return { supabase: makeSupabase() };
});

const sb = supabase as unknown as SupabaseMock;

const search = (query: string, brandId: string | null = null) => ({
  query,
  category: "Clothing",
  brandId,
  filters: DEFAULT_FILTERS,
});

beforeEach(() => {
  sb.__reset();
  resetTextSearchForTests();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("textFilter", () => {
  it("adds brand_name only when asked", () => {
    expect(textFilter("nike", false)).toBe("title.ilike.%nike%,description.ilike.%nike%,category.ilike.%nike%");
    expect(textFilter("nike", true)).toBe(
      "title.ilike.%nike%,description.ilike.%nike%,category.ilike.%nike%,brand_name.ilike.%nike%",
    );
    expect(textFilter("", true)).toBeNull();
  });
});

describe("brand filter", () => {
  it("narrows to one brand", async () => {
    sb.__setTableResult("products", { data: [], error: null });
    await searchProducts(search("", "b1"), 0, 20);
    expect(sb.__lastBuilder("products")!.eq).toHaveBeenCalledWith("brand_id", "b1");
  });

  it("leaves brand_id alone without a brand", async () => {
    sb.__setTableResult("products", { data: [], error: null });
    await searchProducts(search(""), 0, 20);
    expect(sb.__lastBuilder("products")!.eq).not.toHaveBeenCalledWith("brand_id", expect.anything());
  });
});

describe("searchWords", () => {
  it("ignores hyphens, spaces between a lone letter and a word, and case", () => {
    expect(searchWords("tshirt")).toEqual(["tshirt"]);
    expect(searchWords("T-Shirt")).toEqual(["tshirt"]);
    expect(searchWords("t shirt")).toEqual(["tshirt"]);
    expect(searchWords("  green   T - shirt ")).toEqual(["green", "tshirt"]);
  });

  it("drops a plural s but keeps ss and short words", () => {
    expect(searchWords("tshirts")).toEqual(["tshirt"]);
    expect(searchWords("Shoes")).toEqual(["shoe"]);
    expect(searchWords("dress")).toEqual(["dress"]);
    expect(searchWords("bus")).toEqual(["bus"]);
  });

  it("keeps Nepali text, drops punctuation-only words and repeats", () => {
    expect(searchWords("टी-शर्ट")).toEqual(["टीशर्ट"]);
    expect(searchWords("!!! (red) red")).toEqual(["red"]);
    expect(searchWords("   ")).toEqual([]);
  });
});

/** A products query answering 42703 for its first `fails` calls, counted in `calls`. */
function failFirst(fails: number) {
  const state = { calls: 0 };
  sb.from.mockImplementation((table: string) => {
    const builder = jest.requireActual("@/test-utils/supabase-mock").makeSupabase().from(table);
    if (table === "products") {
      state.calls += 1;
      const result =
        state.calls <= fails
          ? { data: null, error: { code: "42703", message: "column does not exist" } }
          : { data: [], error: null, count: 0 };
      builder.then = (ok: (value: unknown) => unknown, err?: (reason: unknown) => unknown) =>
        Promise.resolve(result).then(ok, err);
    }
    return builder;
  });
  return state;
}

/** Each products query's text filters: its ilike calls and or calls. */
const textCalls = () =>
  sb.from.mock.results
    .filter((_, i) => sb.from.mock.calls[i][0] === "products")
    .map((result) => ({
      ilike: (result.value.ilike as jest.Mock).mock.calls,
      or: (result.value.or as jest.Mock).mock.calls.map((call) => call[0]),
    }));

describe("text search", () => {
  it("asks search_text (089) for every word, in any order", async () => {
    sb.__setTableResult("products", { data: [], error: null });
    const page = await searchProducts(search("Green T-Shirts"), 0, 20);
    expect(page).toEqual({ data: [], count: 0 });
    const builder = sb.__lastBuilder("products")!;
    expect(builder.ilike.mock.calls).toEqual([
      ["search_text", "%green%"],
      ["search_text", "%tshirt%"],
    ]);
    expect(builder.or).not.toHaveBeenCalled();
  });

  it("keeps the picks filter alongside the words", async () => {
    sb.__setTableResult("products", { data: [], error: null });
    await searchProducts({ ...search("tshirt"), picks: { categories: ["Clothing"], clothingSize: null, shoeSize: null } }, 0, 20);
    const builder = sb.__lastBuilder("products")!;
    expect(builder.ilike).toHaveBeenCalledWith("search_text", "%tshirt%");
    expect(builder.or).toHaveBeenCalledTimes(1);
  });

  it("falls back to the brand_name search before 089, and stops asking", async () => {
    const state = failFirst(1);
    expect(await searchProducts(search("nike"), 0, 20)).toEqual({ data: [], count: 0 });
    await countProducts(search("puma"));
    expect(state.calls).toBe(3);
    const [first, second, third] = textCalls();
    expect(first.ilike).toEqual([["search_text", "%nike%"]]);
    expect(second).toEqual({ ilike: [], or: [expect.stringContaining("brand_name.ilike.%nike%")] });
    expect(third.or).toEqual([expect.stringContaining("brand_name.ilike.%puma%")]);
  });

  it("falls back to the plain search before 075 as well", async () => {
    const state = failFirst(2);
    expect(await searchProducts(search("nike"), 0, 20)).toEqual({ data: [], count: 0 });
    expect(state.calls).toBe(3);
    const ors = textCalls().map((call) => call.or[0]);
    expect(ors[1]).toContain("brand_name");
    expect(ors[2]).toBe("title.ilike.%nike%,description.ilike.%nike%,category.ilike.%nike%");
  });

  it("other errors are not retried", async () => {
    sb.__setTableResult("products", { data: null, error: { code: "57014", message: "timeout" } });
    expect(await searchProducts(search("nike"), 0, 20)).toBeNull();
    expect(sb.from.mock.calls.filter((call) => call[0] === "products")).toHaveLength(1);
  });
});

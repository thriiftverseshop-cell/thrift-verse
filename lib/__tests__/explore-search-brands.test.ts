/**
 * Explore search and brands (075): the brand filter, and text search also
 * looking in brand_name — falling back to the old search on a database
 * without the column.
 */
import { DEFAULT_FILTERS } from "@/lib/explore-filters";
import { countProducts, resetBrandSearchForTests, searchProducts, textFilter } from "@/lib/explore-search";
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

/** Every `or(...)` the products queries were given, in call order. */
const orCalls = () =>
  sb.from.mock.results
    .filter((_, i) => sb.from.mock.calls[i][0] === "products")
    .map((result) => (result.value.or as jest.Mock).mock.calls.map((call) => call[0]))
    .flat();

beforeEach(() => {
  sb.__reset();
  resetBrandSearchForTests();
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

describe("text search over brand_name", () => {
  it("matches brand_name once 075 is applied", async () => {
    sb.__setTableResult("products", { data: [], error: null });
    const page = await searchProducts(search("nike"), 0, 20);
    expect(page).toEqual({ data: [], count: 0 });
    expect(orCalls()).toEqual([expect.stringContaining("brand_name.ilike.%nike%")]);
  });

  it("retries without brand_name before 075, and stops asking", async () => {
    let calls = 0;
    sb.from.mockImplementation((table: string) => {
      const builder = jest.requireActual("@/test-utils/supabase-mock").makeSupabase().from(table);
      if (table === "products") {
        calls += 1;
        const result =
          calls === 1
            ? { data: null, error: { code: "42703", message: "column products.brand_name does not exist" } }
            : { data: [], error: null, count: 0 };
        builder.then = (ok: (value: unknown) => unknown, err?: (reason: unknown) => unknown) =>
          Promise.resolve(result).then(ok, err);
      }
      return builder;
    });

    const page = await searchProducts(search("nike"), 0, 20);
    expect(page).toEqual({ data: [], count: 0 });
    expect(calls).toBe(2);

    await countProducts(search("puma"));
    expect(calls).toBe(3);
    const ors = sb.from.mock.results.map((r) => (r.value.or as jest.Mock).mock.calls.map((c) => c[0])).flat();
    expect(ors[0]).toContain("brand_name");
    expect(ors[1]).not.toContain("brand_name");
    expect(ors[2]).not.toContain("brand_name");
  });

  it("other errors are not retried", async () => {
    sb.__setTableResult("products", { data: null, error: { code: "57014", message: "timeout" } });
    expect(await searchProducts(search("nike"), 0, 20)).toBeNull();
    expect(sb.from.mock.calls.filter((call) => call[0] === "products")).toHaveLength(1);
  });
});

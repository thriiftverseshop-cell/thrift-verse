import { likePattern, withTaggedFirst } from "@/lib/reel-tagging";
import type { Product } from "@/lib/types/database";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const product = (id: string) => ({ id }) as Product;

describe("likePattern — a search matches what was typed", () => {
  it("wraps the query and escapes wildcards", () => {
    expect(likePattern(" denim ")).toBe("%denim%");
    expect(likePattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
  });
});

describe("withTaggedFirst — a tag never scrolls out of reach", () => {
  it("puts tagged items first, in tag order, without duplicates", () => {
    const listed = withTaggedFirst([product("b"), product("x")], [product("a"), product("b"), product("c")]);
    expect(listed.map((item) => item.id)).toEqual(["b", "x", "a", "c"]);
  });
});

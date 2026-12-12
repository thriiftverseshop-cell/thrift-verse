import { track } from "../events";
import {
  REFINE_WINDOW_MS,
  REPEAT_WINDOW_MS,
  reportSearchResults,
  reportSearchResultSelected,
  resetSearchHistoryForTests,
} from "../search";

jest.mock("../events", () => ({
  ...jest.requireActual("../events"),
  track: jest.fn(),
}));

const calls = () => (track as jest.Mock).mock.calls;
const names = () => calls().map(([name]) => name);

beforeEach(() => {
  resetSearchHistoryForTests();
});

describe("reportSearchResults", () => {
  it("tracks the normalized term, scope and result count", () => {
    expect(reportSearchResults({ query: "  Denim Jacket ", scope: "all", resultCount: 14 }, 0)).toBe(true);
    expect(calls()).toEqual([
      ["search", { search_term: "denim jacket", search_scope: "all", result_count: 14, category: undefined }],
    ]);
  });

  it("adds search_no_results when nothing matched", () => {
    reportSearchResults({ query: "gucci loafers", scope: "all", resultCount: 0, category: "women" }, 0);
    expect(names()).toEqual(["search", "search_no_results"]);
    expect(calls()[1][1]).toEqual({
      search_term: "gucci loafers",
      search_scope: "all",
      result_count: 0,
      category: "women",
    });
  });

  it("counts a term once across result tabs and re-renders", () => {
    reportSearchResults({ query: "jacket", scope: "all", resultCount: 5 }, 0);
    expect(reportSearchResults({ query: "Jacket", scope: "products", resultCount: 3 }, 1_000)).toBe(false);
    expect(reportSearchResults({ query: "jacket", scope: "all", resultCount: 5 }, 2_000)).toBe(false);
    expect(names()).toEqual(["search"]);
  });

  it("counts the same term again after a while", () => {
    reportSearchResults({ query: "jacket", scope: "all", resultCount: 5 }, 0);
    expect(reportSearchResults({ query: "jacket", scope: "all", resultCount: 5 }, REPEAT_WINDOW_MS + 1)).toBe(true);
  });

  it("counts a store's own search separately from Explore", () => {
    reportSearchResults({ query: "jacket", scope: "all", resultCount: 5 }, 0);
    expect(reportSearchResults({ query: "jacket", scope: "store", resultCount: 1 }, 10)).toBe(true);
  });

  it("tracks search_refined when a new term follows shortly after", () => {
    reportSearchResults({ query: "jacket", scope: "all", resultCount: 50 }, 0);
    reportSearchResults({ query: "denim jacket", scope: "all", resultCount: 7 }, 30_000);
    expect(names()).toEqual(["search", "search", "search_refined"]);
    expect(calls()[2][1]).toEqual({
      previous_search_term: "jacket",
      search_term: "denim jacket",
      search_scope: "all",
      result_count: 7,
    });
  });

  it("does not call a search made much later a refinement", () => {
    reportSearchResults({ query: "jacket", scope: "all", resultCount: 50 }, 0);
    reportSearchResults({ query: "shoes", scope: "all", resultCount: 9 }, REFINE_WINDOW_MS + 1);
    expect(names()).toEqual(["search", "search"]);
  });

  it("ignores an empty query and redacts private-looking ones", () => {
    expect(reportSearchResults({ query: "  ", scope: "all", resultCount: 0 })).toBe(false);
    reportSearchResults({ query: "9841234567", scope: "all", resultCount: 0 }, 0);
    expect(calls()[0][1].search_term).toBe("[redacted]");
  });
});

describe("reportSearchResultSelected", () => {
  it("tracks the term, what was tapped and its position", () => {
    reportSearchResultSelected({
      query: "Jacket",
      scope: "products",
      resultType: "product",
      itemId: "p9",
      position: 3,
      category: "Clothing",
    });
    expect(calls()).toEqual([
      [
        "search_result_selected",
        {
          search_term: "jacket",
          search_scope: "products",
          result_type: "product",
          item_id: "p9",
          result_position: 3,
          category: "Clothing",
        },
      ],
    ]);
  });
});

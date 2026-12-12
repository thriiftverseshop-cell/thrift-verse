import { DEFAULT_FILTERS, type ExploreFilters } from "@/lib/explore-filters";
import { track } from "../events";
import { filterChanges, trackFilterChanges } from "../filters";

jest.mock("../events", () => ({
  ...jest.requireActual("../events"),
  track: jest.fn(),
}));

const with_ = (patch: Partial<ExploreFilters>): ExploreFilters => ({ ...DEFAULT_FILTERS, ...patch });

describe("filterChanges", () => {
  it("is empty when nothing changed", () => {
    expect(filterChanges(DEFAULT_FILTERS, { ...DEFAULT_FILTERS })).toEqual([]);
  });

  it("lists each group set to a new value", () => {
    expect(
      filterChanges(DEFAULT_FILTERS, with_({ sizes: ["M", "S"], conditions: ["vintage"], minPrice: 500, maxPrice: 2000 })),
    ).toEqual([
      { kind: "applied", name: "size", value: "M,S" },
      { kind: "applied", name: "condition", value: "vintage" },
      { kind: "applied", name: "price_range", value: "500-2000" },
    ]);
  });

  it("treats the same sizes picked in another order as unchanged", () => {
    expect(filterChanges(with_({ sizes: ["S", "M"] }), with_({ sizes: ["M", "S"] }))).toEqual([]);
  });

  it("writes open-ended price ranges", () => {
    expect(filterChanges(DEFAULT_FILTERS, with_({ maxPrice: 500 }))).toEqual([
      { kind: "applied", name: "price_range", value: "0-500" },
    ]);
    expect(filterChanges(DEFAULT_FILTERS, with_({ minPrice: 2000 }))).toEqual([
      { kind: "applied", name: "price_range", value: "2000-max" },
    ]);
  });

  it("reports a group taken back to any as cleared", () => {
    expect(filterChanges(with_({ district: "Kathmandu", sizes: ["M"] }), with_({ sizes: ["M"] }))).toEqual([
      { kind: "cleared", name: "district" },
    ]);
  });

  it("reports Reset from several groups as one 'all' clear", () => {
    expect(filterChanges(with_({ district: "Lalitpur", sizes: ["M"], department: "women" }), DEFAULT_FILTERS)).toEqual([
      { kind: "cleared", name: "all" },
    ]);
  });

  it("reports a sort change on its own", () => {
    expect(filterChanges(DEFAULT_FILTERS, with_({ sort: "price-asc" }))).toEqual([{ kind: "sort", value: "price-asc" }]);
  });
});

describe("trackFilterChanges", () => {
  it("sends filter_applied, sort_selected and district_selected with result counts", () => {
    trackFilterChanges({
      before: DEFAULT_FILTERS,
      after: with_({ district: "Pokhara", sort: "price-desc", department: "men" }),
      resultsBefore: 120,
      resultsAfter: 8,
      screen: "explore",
    });
    expect((track as jest.Mock).mock.calls).toEqual([
      [
        "filter_applied",
        { category: "men", screen: "explore", filter_name: "department", filter_value: "men", results_before: 120, results_after: 8 },
      ],
      [
        "filter_applied",
        { category: "men", screen: "explore", filter_name: "district", filter_value: "Pokhara", results_before: 120, results_after: 8 },
      ],
      ["district_selected"],
      ["sort_selected", { category: "men", screen: "explore", sort_option: "price-desc" }],
    ]);
  });

  it("sends filter_cleared, and leaves unknown counts out", () => {
    trackFilterChanges({
      before: with_({ conditions: ["excellent"] }),
      after: DEFAULT_FILTERS,
      resultsBefore: null,
      resultsAfter: 300,
      screen: "explore",
    });
    expect((track as jest.Mock).mock.calls).toEqual([
      [
        "filter_cleared",
        { category: undefined, screen: "explore", filter_name: "condition", results_before: undefined, results_after: 300 },
      ],
    ]);
  });
});

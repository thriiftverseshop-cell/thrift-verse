import {
  shopEmptyCopy,
  shopProducts,
  shopSegments,
  shopStatusCounts,
  shopStatusOf,
  storeListingMeta,
} from "@/components/store-shop/shopModels";

type Row = Parameters<typeof shopStatusOf>[0] & { title: string };

const product = (over: Partial<Row> = {}): Row => ({
  title: "Vintage Levi's jacket",
  status: "available",
  verification_status: "verified",
  availability_count: 3,
  created_at: "2026-09-01T00:00:00Z",
  updated_at: "2026-09-01T00:00:00Z",
  ...over,
});

describe("shopStatusOf — which chip a product sits under", () => {
  it("reads the four states a seller acts on", () => {
    expect(shopStatusOf(product())).toBe("active");
    expect(shopStatusOf(product({ status: "out_of_stock" }))).toBe("out_of_stock");
    expect(shopStatusOf(product({ verification_status: "pending" }))).toBe("in_review");
  });

  it("gives a rejected product no chip — it is neither on sale nor waiting", () => {
    expect(shopStatusOf(product({ verification_status: "rejected" }))).toBeNull();
  });

  it("counts out of stock first, however the listing was verified", () => {
    expect(shopStatusOf(product({ status: "out_of_stock", verification_status: "pending" }))).toBe("out_of_stock");
  });
});

describe("shopStatusCounts", () => {
  it("counts every product under All, and only chipped ones under a chip", () => {
    const counts = shopStatusCounts([
      product(),
      product(),
      product({ status: "out_of_stock" }),
      product({ verification_status: "pending" }),
      product({ verification_status: "rejected" }),
    ]);
    expect(counts).toEqual({ all: 5, active: 2, out_of_stock: 1, in_review: 1 });
  });

  it("is all zeros for an empty shop", () => {
    expect(shopStatusCounts([])).toEqual({ all: 0, active: 0, out_of_stock: 0, in_review: 0 });
  });
});

describe("shopProducts — chip plus search", () => {
  const all = [
    product({ title: "Vintage Levi's jacket" }),
    product({ title: "Carhartt work pants", status: "out_of_stock" }),
    product({ title: "Wool overshirt", verification_status: "pending" }),
  ];

  it("shows everything under All", () => {
    expect(shopProducts(all, "all", "")).toHaveLength(3);
  });

  it("narrows to one status", () => {
    expect(shopProducts(all, "out_of_stock", "").map((p) => p.title)).toEqual(["Carhartt work pants"]);
  });

  it("matches a title whatever the case or surrounding spaces", () => {
    expect(shopProducts(all, "all", "  LEVI'S ").map((p) => p.title)).toEqual(["Vintage Levi's jacket"]);
  });

  it("applies the chip and the search together", () => {
    expect(shopProducts(all, "active", "wool")).toEqual([]);
    expect(shopProducts(all, "in_review", "wool")).toHaveLength(1);
  });
});

describe("shopSegments", () => {
  it("carries each side's count", () => {
    expect(shopSegments(24, 12, true)).toEqual([
      { value: "products", label: "Products", count: 24, icon: "tag" },
      { value: "reels", label: "Reels", count: 12, icon: "video" },
    ]);
  });

  it("drops Reels entirely while the flag is off, so no empty segment shows", () => {
    const segments = shopSegments(24, 0, false);
    expect(segments.map((s) => s.value)).toEqual(["products"]);
  });
});

describe("shopEmptyCopy — an empty shelf says why", () => {
  it("blames the search before the filter", () => {
    expect(shopEmptyCopy("active", "levis", true).title).toBe("No match");
    expect(shopEmptyCopy("active", "levis", false).title).toBe("No match");
  });

  it("pitches the + when there is nothing at all", () => {
    expect(shopEmptyCopy("all", "", false).description).toContain("+");
  });

  it("explains an empty chip on a shop that does have products", () => {
    expect(shopEmptyCopy("out_of_stock", "", true).description).toContain("run out");
  });
});

describe("storeListingMeta — the line under a product's title", () => {
  const today = new Date().toISOString();

  it("counts the stock a store has left", () => {
    expect(storeListingMeta(product({ availability_count: 3 }))).toBe("3 in stock");
  });

  it("falls back to the listing date when the count is missing or zero", () => {
    expect(storeListingMeta(product({ availability_count: 0, created_at: today }))).toBe("Listed today");
  });

  it("says out of stock rather than sold — a store restocks", () => {
    expect(storeListingMeta(product({ status: "out_of_stock", availability_count: 0 }))).toBe("Out of stock");
  });

  it("passes review and rejection through unchanged", () => {
    expect(storeListingMeta(product({ verification_status: "pending" }))).toBe("Checking your listing");
    expect(storeListingMeta(product({ verification_status: "rejected" }))).toBe("Not approved");
  });
});

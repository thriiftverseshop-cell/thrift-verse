import {
  barlessRoutes,
  CLOSET_ONLY_ROUTES,
  SHARED_ROUTES,
  STORE_ONLY_ROUTES,
  tabOrder,
} from "@/lib/tab-routes";

const layouts = [{ closet: true }, { closet: false }];

describe("tab-routes — every layout gets a sound bar", () => {
  it("keeps the closet bar exactly as it was", () => {
    expect(tabOrder(true)).toEqual(["home", "explore", "reels", "profile"]);
    expect(barlessRoutes(true)).toEqual(["product", "earnings"]);
  });

  it("gives stores Flow 02 v4's five slots with the create button in the middle", () => {
    const order = tabOrder(false);
    expect(order).toEqual(["home", "shop", "product", "orders", "profile"]);
    expect(order[2]).toBe("product");
  });

  it("keeps Earnings off the store bar, one tap behind the money it describes", () => {
    expect(tabOrder(false)).not.toContain("earnings");
    expect(barlessRoutes(false)).toContain("earnings");
  });

  it("gives Seller view no reels feed tab — a store watches reels in Buyer view", () => {
    expect(tabOrder(false)).not.toContain("reels");
    expect(tabOrder(true)).toContain("reels");
  });

  it("registers every tab and barless route in each layout", () => {
    for (const { closet } of layouts) {
      const registered = closet
        ? [...SHARED_ROUTES, ...CLOSET_ONLY_ROUTES]
        : [...SHARED_ROUTES, ...STORE_ONLY_ROUTES];
      for (const route of [...tabOrder(closet), ...barlessRoutes(closet)]) {
        expect(registered).toContain(route);
      }
    }
  });

  it("never hides the bar on a route the bar shows", () => {
    for (const { closet } of layouts) {
      const barless = barlessRoutes(closet);
      expect(tabOrder(closet).filter((route) => barless.includes(route))).toEqual([]);
    }
  });

  it("keeps Home the initial route", () => {
    expect(SHARED_ROUTES[0]).toBe("home");
  });

  it("registers each layout-only route in one layout only", () => {
    for (const route of [...CLOSET_ONLY_ROUTES, ...STORE_ONLY_ROUTES]) {
      expect(SHARED_ROUTES).not.toContain(route);
    }
  });
});

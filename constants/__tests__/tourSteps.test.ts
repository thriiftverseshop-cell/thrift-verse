jest.mock("@/lib/open-store", () => ({ STORE_DOMAIN: "thriftverse.shop" }));

import { closetTourSteps, storeTourSteps, tabTourKey } from "../tourSteps";

const keys = (steps: { key: string }[]) => steps.map((step) => step.key);

describe("Home guide steps", () => {
  it("closet: search, Explore, Reels, Profile, the Create sheet — and the link once there is one", () => {
    expect(keys(closetTourSteps({ shopHost: null, reelsEnabled: true }))).toEqual([
      "home_search",
      "explore_browse",
      "reels_feed",
      "profile_create",
      "create_options",
    ]);
    expect(keys(closetTourSteps({ shopHost: "sita.thriftverse.shop", reelsEnabled: true }))).toEqual([
      "home_search",
      "explore_browse",
      "reels_feed",
      "profile_create",
      "create_options",
      "profile_link",
    ]);
  });

  it("closet: opens each tab, and the Create sheet on its step only", () => {
    const steps = closetTourSteps({ shopHost: "sita.thriftverse.shop", reelsEnabled: true });
    expect(steps.map((step) => step.screen)).toEqual(["home", "explore", "reels", "profile", "profile", "profile"]);
    expect(steps.filter((step) => step.sheet).map((step) => step.key)).toEqual(["create_options"]);
  });

  it("closet: the Create sheet step only while reels are on (otherwise + skips the sheet)", () => {
    const keysFor = (reelsEnabled: boolean) => keys(closetTourSteps({ shopHost: null, reelsEnabled }));
    expect(keysFor(true)).toContain("create_options");
    expect(keysFor(false)).not.toContain("create_options");
  });

  it("closet: no Reels step while reels are off", () => {
    expect(keys(closetTourSteps({ shopHost: null, reelsEnabled: false }))).not.toContain("reels_feed");
  });

  it("closet: names the real link once seller setup is done, a placeholder before", () => {
    const steps = (shopHost: string | null) => closetTourSteps({ shopHost, reelsEnabled: false });
    expect(steps("sita.thriftverse.shop").find((step) => step.key === "profile_link")!.description).toContain("sita.thriftverse.shop");
    expect(steps(null).find((step) => step.key === "profile_create")!.description).toContain("yourname.thriftverse.shop");
  });

  it("store: +, storefront, Shop, Orders", () => {
    const steps = storeTourSteps({ shopHost: "kathmanduvintage.thriftverse.shop", reelsEnabled: true });
    expect(keys(steps)).toEqual(["tab_product", "home_storefront", "tab_shop", "tab_orders"]);
    expect(steps[1].description).toContain("kathmanduvintage.thriftverse.shop");
    // The store guide never leaves Home or opens a sheet.
    expect(steps.every((step) => (!step.screen || step.screen === "home") && !step.sheet)).toBe(true);
  });

  it("store: points at the setup callout until selling is set up", () => {
    expect(keys(storeTourSteps({ shopHost: null, reelsEnabled: false }))).toContain("home_setup");
  });

  it("maps tab routes to anchors, and Home to none", () => {
    expect(tabTourKey("product")).toBe("tab_product");
    expect(tabTourKey("home")).toBeNull();
  });
});

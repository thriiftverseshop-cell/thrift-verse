import { setClaritySessionTag, trackClarityEvent } from "../clarity";
import { Events, REPORT_NAMES, creatorParams, reportEventName, setAnalyticsContext, track } from "../events";
import { enqueueEvent } from "../sink";

jest.mock("../clarity", () => ({
  setClaritySessionTag: jest.fn(),
  trackClarityEvent: jest.fn(),
  setClarityScreen: jest.fn(),
}));
jest.mock("../sink", () => ({
  enqueueEvent: jest.fn(),
  currentSessionId: () => "session-1",
}));

const storedRow = () => (enqueueEvent as jest.Mock).mock.calls.at(-1)[0];

beforeEach(() => {
  setAnalyticsContext({
    platform: "android",
    appVersion: "1.4.1 (2)",
    activeRole: "buyer",
    accountType: "closet",
    roles: "buyer,seller",
    screen: "explore",
    userId: "u1",
    isInfluencer: false,
  });
});

describe("track", () => {
  it("sends Clarity the shared name and stores the doc's name with details and context", () => {
    track(Events.SEARCH, { search_term: "jacket", result_count: 12 });
    expect(trackClarityEvent).toHaveBeenCalledWith("search");
    expect(storedRow()).toEqual({
      event_name: "search_performed",
      params: { search_term: "jacket", result_count: 12 },
      session_id: "session-1",
      platform: "android",
      app_version: "1.4.1 (2)",
      active_role: "buyer",
      account_type: "closet",
      roles: "buyer,seller",
      screen: "explore",
      client_ts: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
    });
  });

  it("keeps a screen the event names itself over the current one", () => {
    track(Events.FILTER_OPENED, { screen: "store" });
    expect(storedRow().screen).toBe("store");
  });

  it("cleans details before storing them", () => {
    track(Events.PRODUCT_VIEWED, { item_name: "x".repeat(150) });
    expect(storedRow().params.item_name).toHaveLength(100);
  });

  it("never sends user_id: the database stamps it from the login", () => {
    track(Events.APP_OPEN);
    expect(storedRow()).not.toHaveProperty("user_id");
  });

  it("passes only the fixed session labels to Clarity, never details", () => {
    track(Events.PAYMENT_FAILED, { payment_method: "esewa", error_code: "failed", value: 2500 });
    expect(setClaritySessionTag).toHaveBeenCalledWith("payment_method", "esewa");
    expect(setClaritySessionTag).toHaveBeenCalledTimes(1);
    expect(trackClarityEvent).toHaveBeenCalledWith("payment_failed");
  });

  it("never throws, even when storing does", () => {
    (enqueueEvent as jest.Mock).mockImplementationOnce(() => {
      throw new Error("storage full");
    });
    expect(() => track(Events.APP_OPEN)).not.toThrow();
  });

  it("works without details", () => {
    track(Events.LOGOUT);
    expect(storedRow()).toMatchObject({ event_name: "logout", params: {}, active_role: "buyer" });
  });
});

describe("creatorParams", () => {
  it("adds creator_id only for an approved influencer", () => {
    expect(creatorParams()).toEqual({});
    setAnalyticsContext({ isInfluencer: true });
    expect(creatorParams()).toEqual({ creator_id: "u1" });
  });
});

/**
 * Every event in "Thriftverse — Mobile App Analytics Tracking", section 1.
 * Each must be a name the app stores. screen_view is stored by
 * trackScreen (session.ts). add_to_cart / remove_from_cart are left out on
 * purpose: the app has no cart — Buy now goes straight to checkout (buy_now).
 */
const DOC_EVENTS = [
  // A. App usage
  "app_open",
  "onboarding_started",
  "onboarding_completed",
  "sign_up",
  "login",
  "user_role_selected",
  "user_role_changed",
  // B. Search
  "search_performed",
  "search_result_selected",
  "search_no_results",
  "search_refined",
  // C. Categories and filters
  "category_selected",
  "filter_opened",
  "filter_applied",
  "filter_cleared",
  "sort_selected",
  // D. Shopping
  "product_viewed",
  "product_shared",
  "wishlist_added",
  "wishlist_removed",
  "checkout_started",
  "checkout_failed",
  "purchase_completed",
  "payment_failed",
  // E. Sellers
  "seller_onboarding_started",
  "seller_onboarding_completed",
  "listing_started",
  "listing_published",
  "listing_edit_started",
  "listing_edit_completed",
  "inventory_updated",
  "seller_order_received",
  "seller_order_fulfilled",
  // F. Influencers
  "creator_profile_completed",
  "referral_link_clicked",
  "referral_purchase",
];

describe("coverage of the tracking doc", () => {
  const stored = new Set(Object.values(Events).map((event) => reportEventName(event)));

  it.each(DOC_EVENTS)("stores %s", (name) => {
    expect(stored).toContain(name);
  });

  it("uses names the table accepts (083: letters, digits and _, up to 40)", () => {
    for (const name of [...stored, "screen_view"]) expect(name).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
  });

  it("only renames events that exist", () => {
    const names = new Set<string>(Object.values(Events));
    for (const event of Object.keys(REPORT_NAMES)) expect(names).toContain(event);
  });
});

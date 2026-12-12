import { setClarityScreen } from "../clarity";
import { getAnalyticsContext, setAnalyticsContext, storeEvent, track } from "../events";
import {
  accountTypeFor,
  activeRoleFor,
  getPreviousScreen,
  resetScreenHistoryForTests,
  rolesFor,
  trackAppOpen,
  trackScreen,
} from "../session";

jest.mock("../clarity", () => ({ setClarityScreen: jest.fn() }));
jest.mock("../events", () => ({
  ...jest.requireActual("../events"),
  track: jest.fn(),
  storeEvent: jest.fn(),
}));

const signedIn = { signedIn: true, isInfluencer: false, homeMode: null };

describe("activeRoleFor", () => {
  it("is guest when signed out", () => {
    expect(activeRoleFor({ ...signedIn, signedIn: false, sellerType: "store" })).toBe("guest");
  });

  it("is seller for stores and buyer for closets and buyers", () => {
    expect(activeRoleFor({ ...signedIn, sellerType: "store" })).toBe("seller");
    expect(activeRoleFor({ ...signedIn, sellerType: "closet" })).toBe("buyer");
    expect(activeRoleFor({ ...signedIn, sellerType: null })).toBe("buyer");
  });

  it("follows an influencer's chosen view, once it has loaded", () => {
    expect(activeRoleFor({ ...signedIn, sellerType: "closet", isInfluencer: true, homeMode: "seller" })).toBe("seller");
    expect(activeRoleFor({ ...signedIn, sellerType: "store", isInfluencer: true, homeMode: "buyer" })).toBe("buyer");
    expect(activeRoleFor({ ...signedIn, sellerType: "store", isInfluencer: true, homeMode: null })).toBe("seller");
  });

  it("ignores a saved view for someone who isn't an influencer", () => {
    expect(activeRoleFor({ ...signedIn, sellerType: "store", homeMode: "buyer" })).toBe("seller");
  });
});

describe("accountTypeFor and rolesFor", () => {
  it("names the account", () => {
    expect(accountTypeFor({ signedIn: false, sellerType: "store" })).toBe("guest");
    expect(accountTypeFor({ signedIn: true, sellerType: "closet" })).toBe("closet");
    expect(accountTypeFor({ signedIn: true, sellerType: undefined })).toBe("buyer");
  });

  it("lists every role an account can take", () => {
    expect(rolesFor({ signedIn: true, sellerType: "closet", isInfluencer: false })).toBe("buyer,seller");
    expect(rolesFor({ signedIn: true, sellerType: "store", isInfluencer: true })).toBe("seller,influencer");
    expect(rolesFor({ signedIn: true, sellerType: null, isInfluencer: false })).toBe("buyer");
    expect(rolesFor({ signedIn: false, sellerType: null, isInfluencer: false })).toBe("guest");
  });
});

describe("trackScreen", () => {
  beforeEach(() => {
    resetScreenHistoryForTests();
    setAnalyticsContext({ platform: "ios", appVersion: "1.4.1 (2)", activeRole: "buyer" });
  });

  it("sends a screen_view with the previous screen, and names the Clarity page", () => {
    trackScreen("home");
    trackScreen("product/[id]");
    expect(storeEvent).toHaveBeenLastCalledWith("screen_view", {
      screen: "product/[id]",
      previous_screen: "home",
    });
    expect(setClarityScreen).toHaveBeenLastCalledWith("product/[id]");
    expect(getPreviousScreen()).toBe("home");
    expect(getAnalyticsContext().screen).toBe("product/[id]");
  });

  it("ignores a repeat of the current screen", () => {
    trackScreen("explore");
    trackScreen("explore");
    expect(storeEvent).toHaveBeenCalledTimes(1);
  });

  it("sends no previous_screen for the first screen", () => {
    trackScreen("index");
    expect((storeEvent as jest.Mock).mock.calls[0][1].previous_screen).toBeUndefined();
  });
});

describe("trackAppOpen", () => {
  it("tracks app_open with how the app was opened", () => {
    trackAppOpen("resume");
    expect(track).toHaveBeenCalledWith("app_open", { source: "resume" });
  });
});

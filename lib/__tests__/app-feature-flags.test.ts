/**
 * Admin-set feature switches (091): loading, the saved copy, falling back
 * when the table isn't there, and which flags the admin's value decides.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getAdminFlags,
  refreshAdminFlags,
  resetAdminFlagsForTests,
  subscribeAdminFlags,
} from "@/lib/app-feature-flags";
import { adminValue, FeatureFlags } from "@/lib/feature-flags";
import { supabase } from "@/lib/supabase";
import type { SupabaseMock } from "@/test-utils/supabase-mock";

jest.mock("@/lib/supabase", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use imports
  const { makeSupabase } = require("@/test-utils/supabase-mock");
  return { supabase: makeSupabase() };
});
jest.mock("posthog-react-native", () => ({ usePostHog: jest.fn() }));

const sb = supabase as unknown as SupabaseMock;

const rows = [
  { key: "reels", enabled: true },
  { key: "make-offer", enabled: false },
  { key: "influencer", enabled: true },
];

beforeEach(async () => {
  sb.__reset();
  resetAdminFlagsForTests();
  await AsyncStorage.clear();
});

describe("refreshAdminFlags", () => {
  it("loads the switches and saves them on the phone", async () => {
    sb.__setTableResult("app_feature_flags", { data: rows, error: null });
    await refreshAdminFlags();
    expect(getAdminFlags()).toEqual({ reels: true, "make-offer": false, influencer: true });
    expect(JSON.parse((await AsyncStorage.getItem("app-feature-flags:v1"))!)).toEqual(getAdminFlags());
  });

  it("knows nothing while the table is missing (091 not applied)", async () => {
    sb.__setTableResult("app_feature_flags", { data: null, error: { code: "42P01", message: "missing" } });
    await refreshAdminFlags();
    expect(getAdminFlags()).toBeNull();
  });

  it("keeps the last values when a later fetch fails", async () => {
    sb.__setTableResult("app_feature_flags", { data: rows, error: null });
    await refreshAdminFlags();
    sb.__setTableResult("app_feature_flags", { data: null, error: { message: "offline" } });
    await refreshAdminFlags();
    expect(getAdminFlags()).toEqual({ reels: true, "make-offer": false, influencer: true });
  });

  it("tells subscribers only when something changed", async () => {
    sb.__setTableResult("app_feature_flags", { data: rows, error: null });
    const listener = jest.fn();
    subscribeAdminFlags(listener);
    await refreshAdminFlags();
    await refreshAdminFlags();
    expect(listener).toHaveBeenCalledTimes(1);
    const first = getAdminFlags();

    sb.__setTableResult("app_feature_flags", { data: [{ key: "reels", enabled: false }], error: null });
    await refreshAdminFlags();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(getAdminFlags()).not.toBe(first);
    expect(getAdminFlags()).toEqual({ reels: false });
  });
});

describe("subscribeAdminFlags", () => {
  it("shows the saved copy at once when the fetch can't answer", async () => {
    await AsyncStorage.setItem("app-feature-flags:v1", JSON.stringify({ reels: false }));
    sb.__setTableResult("app_feature_flags", { data: null, error: { message: "offline" } });
    const listener = jest.fn();
    subscribeAdminFlags(listener);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(getAdminFlags()).toEqual({ reels: false });
    expect(listener).toHaveBeenCalled();
  });
});

describe("adminValue", () => {
  const admin = { reels: false, "make-offer": true, influencer: false, "referral-code": true };

  it("decides reels, make-offer and influencer", () => {
    expect(adminValue(FeatureFlags.REELS, admin)).toBe(false);
    expect(adminValue(FeatureFlags.MAKE_OFFER, admin)).toBe(true);
    expect(adminValue(FeatureFlags.INFLUENCER, admin)).toBe(false);
  });

  it("leaves other flags, and anything not loaded, to .env and PostHog", () => {
    expect(adminValue(FeatureFlags.REFERRAL_CODE, admin)).toBeUndefined();
    expect(adminValue(FeatureFlags.FOUNDER_CIRCLE, admin)).toBeUndefined();
    expect(adminValue(FeatureFlags.REELS, null)).toBeUndefined();
    expect(adminValue(FeatureFlags.REELS, {})).toBeUndefined();
  });
});

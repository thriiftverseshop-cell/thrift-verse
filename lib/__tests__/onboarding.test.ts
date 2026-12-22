import {
  isOnboardingComplete,
  isSellerOnboardingComplete,
  phonePromptReason,
  previousOnboardingRoute,
  resolveOnboardingRoute,
} from "../onboarding";

// Minimal profile factory — only the fields the resolver/helpers read.
const profile = (over: Record<string, any> = {}): any => ({
  auth_completed: false,
  name: "Jane",
  store_username: "jane",
  signup_step: 2,
  seller_onboarding_completed: false,
  seller_data: null,
  phone_number: null,
  payment_username: null,
  payment_qr_image: null,
  ...over,
});

const emailUser = { app_metadata: { provider: "email" } };
const oauthUser = { app_metadata: { provider: "google" } };

describe("isOnboardingComplete", () => {
  it("false until auth_completed + name + store_username all present", () => {
    expect(isOnboardingComplete(null)).toBe(false);
    expect(isOnboardingComplete(profile({ auth_completed: false }))).toBe(false);
    expect(
      isOnboardingComplete(profile({ auth_completed: true, store_username: "" })),
    ).toBe(false);
    expect(isOnboardingComplete(profile({ auth_completed: true }))).toBe(true);
  });
});

describe("isSellerOnboardingComplete", () => {
  it("true when the explicit flag is set", () => {
    expect(
      isSellerOnboardingComplete(profile({ seller_onboarding_completed: true })),
    ).toBe(true);
  });

  it("derived fallback requires the full seller dataset", () => {
    expect(
      isSellerOnboardingComplete(
        profile({
          seller_data: { district: "Kathmandu" },
          phone_number: "9800000000",
          payment_username: "jane@esewa",
          payment_qr_image: "https://x/qr.png",
        }),
      ),
    ).toBe(true);
    // Missing payment QR → not complete.
    expect(
      isSellerOnboardingComplete(
        profile({
          seller_data: { district: "Kathmandu" },
          phone_number: "9800000000",
          payment_username: "jane@esewa",
        }),
      ),
    ).toBe(false);
  });
});

describe("resolveOnboardingRoute", () => {
  it("unauthenticated when no user", () => {
    expect(resolveOnboardingRoute(null, null).status).toBe("unauthenticated");
  });

  it("password_recovery wins when recovery pending", () => {
    expect(
      resolveOnboardingRoute(profile(), emailUser, { recoveryPending: true })
        .status,
    ).toBe("password_recovery");
  });

  it("profile_incomplete when authed but no profile row", () => {
    expect(resolveOnboardingRoute(null, emailUser).status).toBe(
      "profile_incomplete",
    );
  });

  it("oauth_profile_setup for OAuth user at step <= 1", () => {
    expect(
      resolveOnboardingRoute(
        profile({ auth_completed: false, signup_step: 1 }),
        oauthUser,
      ).status,
    ).toBe("oauth_profile_setup");
  });

  it("signup_incomplete resumes at signup_step + 1 for email user mid-flow", () => {
    const r = resolveOnboardingRoute(
      profile({ auth_completed: false, signup_step: 3 }),
      emailUser,
    );
    expect(r.status).toBe("signup_incomplete");
    expect(r.resumeStep).toBe(4);
  });

  it("ready for a completed closet user (auth_completed at step 3, not 6)", () => {
    expect(
      resolveOnboardingRoute(
        profile({ auth_completed: true, signup_step: 6 }),
        emailUser,
      ).status,
    ).toBe("ready");
  });

  it("ready does NOT require seller onboarding", () => {
    const closet = profile({
      auth_completed: true,
      seller_onboarding_completed: false,
    });
    expect(resolveOnboardingRoute(closet, emailUser).status).toBe("ready");
    expect(isSellerOnboardingComplete(closet)).toBe(false);
  });
});

describe("previousOnboardingRoute", () => {
  it("step 1 → sign-in (nothing before the first step)", () => {
    expect(previousOnboardingRoute(1)).toBe("/(auth)/signin");
  });

  it("step 2 → step 1 (edit email / re-send code)", () => {
    expect(previousOnboardingRoute(2)).toBe("/(auth)/signup-step1");
  });

  it("step 3 → exits to home (first post-verification step, no back to OTP)", () => {
    expect(previousOnboardingRoute(3)).toBe("/(tabs)/home");
  });

  it("step 4 → step 3 and step 5 → step 4", () => {
    expect(previousOnboardingRoute(4)).toBe("/(auth)/signup-step3");
    expect(previousOnboardingRoute(5)).toBe("/(auth)/signup-step4");
  });

  it("step 6 → step 5 for store, step 3 for closet", () => {
    expect(previousOnboardingRoute(6, { sellerType: "store" })).toBe(
      "/(auth)/signup-step5",
    );
    expect(previousOnboardingRoute(6, { sellerType: "closet" })).toBe(
      "/(auth)/signup-step3",
    );
  });

  it("unknown step falls back to sign-in", () => {
    expect(previousOnboardingRoute(99)).toBe("/(auth)/signin");
  });
});

describe("phonePromptReason", () => {
  const seller = { seller_onboarding_completed: true };

  it("null without a profile or for a valid Nepali mobile", () => {
    expect(phonePromptReason(null)).toBeNull();
    expect(phonePromptReason(profile({ ...seller, phone_number: "9812345678" }))).toBeNull();
    expect(phonePromptReason(profile({ phone_number: "9612345678" }))).toBeNull();
  });

  it("missing only for a seller who finished setup", () => {
    expect(phonePromptReason(profile(seller))).toBe("missing");
    // Buyers / closets who never set up selling aren't nagged.
    expect(phonePromptReason(profile())).toBeNull();
  });

  it("invalid for any saved number that isn't 96/97/98 + 8 digits", () => {
    // Old 10-digit numbers from before migration 087 — closets included.
    expect(phonePromptReason(profile({ phone_number: "5612345678" }))).toBe("invalid");
    expect(phonePromptReason(profile({ ...seller, phone_number: "6112345678" }))).toBe("invalid");
    expect(phonePromptReason(profile({ phone_number: "9512345678" }))).toBe("invalid");
  });
});

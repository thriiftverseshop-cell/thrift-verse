import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  SIGNUP_DRAFT_RESUME_MS,
  getSignupDraft,
  isSignupDraftResumable,
  saveSignupDraft,
} from "../signupDraft";

const SIGNUP_DRAFT_KEY = "@thriftverse:signup_draft";

describe("saveSignupDraft — stamps the moment the code was sent", () => {
  it("records savedAt so the draft can expire", async () => {
    const before = Date.now();
    await saveSignupDraft({ name: "Hima", email: "hima@example.com" });

    const draft = await getSignupDraft();
    expect(draft?.email).toBe("hima@example.com");
    expect(draft?.savedAt).toBeGreaterThanOrEqual(before);
  });
});

describe("isSignupDraftResumable — the gate on the OTP screen", () => {
  it("resumes a draft whose code can still be live", () => {
    expect(
      isSignupDraftResumable({
        name: "Hima",
        email: "hima@example.com",
        savedAt: Date.now() - 60_000,
      }),
    ).toBe(true);
  });

  it("refuses one older than the purge window", () => {
    // Migration 026 has already deleted the unconfirmed user by now, so the
    // OTP screen would be a dead end the user cannot get past.
    expect(
      isSignupDraftResumable({
        name: "Hima",
        email: "hima@example.com",
        savedAt: Date.now() - SIGNUP_DRAFT_RESUME_MS - 1,
      }),
    ).toBe(false);
  });

  it("refuses a pre-TTL draft that carries no timestamp", async () => {
    // Written by an older build — possibly months ago, possibly for an address
    // that turned out to be already registered. An undatable draft must never
    // outrank the sign-in screen on launch.
    await AsyncStorage.setItem(
      SIGNUP_DRAFT_KEY,
      JSON.stringify({ name: "Hima", email: "hima@example.com" }),
    );

    expect(isSignupDraftResumable(await getSignupDraft())).toBe(false);
  });

  it("refuses an absent or email-less draft", () => {
    expect(isSignupDraftResumable(null)).toBe(false);
    expect(
      isSignupDraftResumable({ name: "Hima", email: "", savedAt: Date.now() }),
    ).toBe(false);
  });
});

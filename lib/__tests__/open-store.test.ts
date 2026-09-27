import { patchStoreSignupDraft } from "../open-store-draft";

jest.mock("@/lib/supabase", () => {
  const { makeSupabase } = require("@/test-utils/supabase-mock");
  return { supabase: makeSupabase() };
});

import type { SupabaseMock } from "@/test-utils/supabase-mock";
import { supabase } from "@/lib/supabase";
import {
  confirmStoreAccount,
  mergeSellerData,
  resolveOpenStoreResume,
  resumeOpenStoreRoute,
  saveOpenStoreStep,
  storeHostFor,
  storeUrlFor,
  switchStoreToCloset,
  STORE_DOMAIN,
} from "../open-store";

const sb = supabase as unknown as SupabaseMock;

/**
 * The two account shapes the whole auth flow forks on. A `closet` user sells
 * from their own wardrobe and finishes onboarding at verification; a `store`
 * user has three further screens (presence → payout → verify) that live outside
 * the signup wizard entirely.
 */
const closet = (over: Record<string, any> = {}): any => ({
  seller_type: "closet",
  seller_onboarding_completed: false,
  bio: null,
  address: null,
  seller_data: null,
  ...over,
});

const store = (over: Record<string, any> = {}): any => ({
  seller_type: "store",
  // Answered "Do you run a store?" — every new open-store signup has this.
  store_confirmed_at: "2026-09-27T00:00:00.000Z",
  seller_onboarding_completed: false,
  bio: null,
  address: null,
  seller_data: null,
  ...over,
});

/** A store that has filled in every presence field (step: presence → payout). */
const storeWithPresence = (over: Record<string, any> = {}) =>
  store({
    bio: "Preloved denim, curated weekly.",
    address: "Jhamsikhel, Lalitpur",
    seller_data: { district: "Lalitpur" },
    ...over,
  });

beforeEach(() => {
  sb.__reset();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

// ───────────────────────────────────────────────────────────────────────────
describe("resumeOpenStoreRoute — closet users must never enter the store flow", () => {
  it("returns null for a closet user, however incomplete", () => {
    // This is the guard that keeps a closet account out of /open-store/*.
    expect(resumeOpenStoreRoute(closet())).toBeNull();
    expect(
      resumeOpenStoreRoute(closet({ bio: "hi", address: "there" })),
    ).toBeNull();
  });

  it("returns null when there is no profile row at all", () => {
    expect(resumeOpenStoreRoute(null)).toBeNull();
  });

  it("returns null for a null / undefined / unknown seller_type", () => {
    expect(resumeOpenStoreRoute(store({ seller_type: null }))).toBeNull();
    expect(resumeOpenStoreRoute(store({ seller_type: undefined }))).toBeNull();
    expect(resumeOpenStoreRoute(store({ seller_type: "boutique" }))).toBeNull();
  });
});

describe("resumeOpenStoreRoute — store users resume from the profile alone", () => {
  it("sends a bare store account to presence", () => {
    expect(resumeOpenStoreRoute(store())).toBe("/open-store/presence");
  });

  it("sends a store with full presence on to payout", () => {
    expect(resumeOpenStoreRoute(storeWithPresence())).toBe("/open-store/payout");
  });

  it.each([
    ["bio", { bio: null }],
    ["address", { address: null }],
    ["seller_data.district", { seller_data: {} }],
    ["seller_data entirely", { seller_data: null }],
  ])("falls back to presence when %s is missing", (_label, over) => {
    // All three fields are required — any one missing means the presence screen
    // was never completed, so payout would be asking for a payout on nothing.
    expect(resumeOpenStoreRoute(storeWithPresence(over))).toBe(
      "/open-store/presence",
    );
  });

  it("treats an empty string as missing, not as filled in", () => {
    expect(resumeOpenStoreRoute(storeWithPresence({ bio: "" }))).toBe(
      "/open-store/presence",
    );
    expect(resumeOpenStoreRoute(storeWithPresence({ address: "" }))).toBe(
      "/open-store/presence",
    );
  });

  it("returns null once presence and payout landed — the store is open", () => {
    // Step 5 (verification) is skippable by design: a user who skipped it is
    // finished, not stuck. Routing them back would trap them in the flow.
    expect(
      resumeOpenStoreRoute(storeWithPresence({ seller_onboarding_completed: true })),
    ).toBeNull();
  });

  it("still asks for presence after payout — legacy stores skipped it", () => {
    // Migration 025 marked old stores sellable on payout alone; they never gave
    // a bio or district, and the new flow requires both.
    // Already open, so it gets the short finish-setup version, not the wizard.
    expect(
      resumeOpenStoreRoute(store({ seller_onboarding_completed: true })),
    ).toBe("/open-store/presence?mode=complete");
  });

  it("asks an open store for a wiped address in finish-setup mode", () => {
    // Before migration 052 every sign-in reset profiles.address to ''. The
    // store must land on the short version, which ends on the dashboard.
    expect(
      resumeOpenStoreRoute(
        storeWithPresence({ address: "", seller_onboarding_completed: true }),
      ),
    ).toBe("/open-store/presence?mode=complete");
  });
});

describe("resumeOpenStoreRoute — stores that never confirmed they are stores", () => {
  it("sends an unconfirmed store to confirm before anything else", () => {
    // Every store created before migration 050, however complete.
    expect(resumeOpenStoreRoute(store({ store_confirmed_at: null }))).toBe(
      "/open-store/confirm",
    );
    expect(
      resumeOpenStoreRoute(
        storeWithPresence({ store_confirmed_at: null, seller_onboarding_completed: true }),
      ),
    ).toBe("/open-store/confirm");
  });

  it("never asks a closet, confirmed or not", () => {
    expect(resumeOpenStoreRoute(closet({ store_confirmed_at: null }))).toBeNull();
  });
});

describe("confirmStoreAccount / switchStoreToCloset", () => {
  it("records the answer and nothing else for a store", async () => {
    await expect(confirmStoreAccount("user-1")).resolves.toEqual({ success: true });
    const patch = sb.__lastBuilder("profiles")!.update.mock.calls[0][0];
    expect(Object.keys(patch)).toEqual(["store_confirmed_at"]);
  });

  it("only flips the type when switching to a closet — no data is cleared", async () => {
    await expect(switchStoreToCloset("user-1")).resolves.toEqual({ success: true });
    const patch = sb.__lastBuilder("profiles")!.update.mock.calls[0][0];
    expect(patch.seller_type).toBe("closet");
    expect(Object.keys(patch).sort()).toEqual(["seller_type", "store_confirmed_at"]);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe("resolveOpenStoreResume — profile wins, then the draft", () => {
  it("returns the profile's step without touching the draft", async () => {
    await patchStoreSignupDraft({ email: "rima@example.com", awaitingVerification: true });
    await expect(resolveOpenStoreResume(store())).resolves.toBe(
      "/open-store/presence",
    );
  });

  it("never lets a stale draft reopen a finished store", async () => {
    // The bug this guards: a draft that outlived its clear would drag a live
    // store back to the OTP screen on every sign-in.
    await patchStoreSignupDraft({ email: "rima@example.com", awaitingVerification: true });
    await expect(
      resolveOpenStoreResume(storeWithPresence({ seller_onboarding_completed: true })),
    ).resolves.toBeNull();
  });

  it("resumes at the OTP screen when a verified account does not exist yet", async () => {
    // Steps 1–2 happen before any profile row, so the draft is the only record.
    await patchStoreSignupDraft({ email: "rima@example.com", awaitingVerification: true });
    await expect(resolveOpenStoreResume(null)).resolves.toBe("/open-store/verify");
  });

  it("ignores a half-typed draft where signUp never ran", async () => {
    // Without `awaitingVerification` there is no code in anyone's inbox — the
    // OTP screen would wait forever on a mail that was never sent.
    await patchStoreSignupDraft({ email: "rima@example.com" });
    await expect(resolveOpenStoreResume(null)).resolves.toBeNull();
  });

  it("ignores a draft flagged for verification but missing the email", async () => {
    await patchStoreSignupDraft({ awaitingVerification: true });
    await expect(resolveOpenStoreResume(null)).resolves.toBeNull();
  });

  it("never sends a signed-in CLOSET user to the store OTP screen", async () => {
    // The bug this guards: the draft is cleared only on successful
    // verification, so abandoning "Open a store" after step 1 left a live
    // `awaitingVerification` draft on the device forever. The old
    // `seller_type === "store"` guard shielded store accounts only, so every
    // later launch and sign-in bounced a closet user to /open-store/verify
    // while they were already signed in to their own account.
    //
    // Steps 1-2 create their own account via signUp(), so any existing profile
    // means the draft cannot be live.
    await patchStoreSignupDraft({ email: "rima@example.com", awaitingVerification: true });
    await expect(resolveOpenStoreResume(closet())).resolves.toBeNull();
  });

  it("still resumes the OTP screen when no account exists yet", async () => {
    // The draft's real purpose: steps 1-2 happen before any profile row, so a
    // signed-out device mid-signup must still pick up where it left off.
    await patchStoreSignupDraft({ email: "rima@example.com", awaitingVerification: true });
    await expect(resolveOpenStoreResume(null)).resolves.toBe("/open-store/verify");
  });

  it("returns null when there is neither a store profile nor a draft", async () => {
    await expect(resolveOpenStoreResume(closet())).resolves.toBeNull();
    await expect(resolveOpenStoreResume(null)).resolves.toBeNull();
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe("mergeSellerData — the JSONB column is replaced, not merged", () => {
  it("keeps fields written by an earlier step", () => {
    // Writing `{ district }` alone would silently erase the store name saved
    // two screens earlier, because Supabase replaces JSONB wholesale.
    expect(
      mergeSellerData({ store_name: "Rima's Rack" } as any, { district: "Lalitpur" }),
    ).toEqual({ store_name: "Rima's Rack", district: "Lalitpur" });
  });

  it("lets the patch win on a conflicting key", () => {
    expect(
      mergeSellerData({ district: "Kathmandu" } as any, { district: "Lalitpur" }),
    ).toEqual({ district: "Lalitpur" });
  });

  it("treats null/undefined current data as empty", () => {
    expect(mergeSellerData(null, { district: "Lalitpur" })).toEqual({
      district: "Lalitpur",
    });
    expect(mergeSellerData(undefined, { district: "Lalitpur" })).toEqual({
      district: "Lalitpur",
    });
  });

  it("does not mutate the object it was given", () => {
    const current = { store_name: "Rima's Rack" } as any;
    mergeSellerData(current, { district: "Lalitpur" });
    expect(current).toEqual({ store_name: "Rima's Rack" });
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe("saveOpenStoreStep", () => {
  it("writes the patch against the user's row", async () => {
    await expect(
      saveOpenStoreStep("user-1", { bio: "Preloved denim" }),
    ).resolves.toEqual({ success: true });

    expect(sb.from).toHaveBeenCalledWith("profiles");
    expect(sb.__lastBuilder("profiles")!.update).toHaveBeenCalledWith({
      bio: "Preloved denim",
    });
    expect(sb.__lastBuilder("profiles")!.eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("returns a display-ready message on failure, not the raw error", async () => {
    sb.__setTableResult("profiles", {
      data: null,
      error: { message: 'duplicate key value violates unique constraint "x"' },
    });

    await expect(saveOpenStoreStep("user-1", { bio: "x" })).resolves.toEqual({
      success: false,
      error: "We couldn't save that. Check your connection and try again.",
    });
  });
});

describe("store URLs", () => {
  it("builds the subdomain URL and host from a username", () => {
    expect(storeUrlFor("rima")).toBe(`https://rima.${STORE_DOMAIN}/`);
    expect(storeHostFor("rima")).toBe(`rima.${STORE_DOMAIN}`);
  });
});

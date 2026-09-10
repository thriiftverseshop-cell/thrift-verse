import type { SupabaseMock } from "@/test-utils/supabase-mock";
import { fakeUser } from "@/test-utils/supabase-mock";

jest.mock("@/lib/supabase", () => {
  const { makeSupabase } = require("@/test-utils/supabase-mock");
  return { supabase: makeSupabase() };
});

import { supabase } from "@/lib/supabase";
import { healOnboardingFlags } from "../heal-onboarding";

const sb = supabase as unknown as SupabaseMock;

/** A profile the trigger seeded: real user, but flags still claim mid-wizard. */
const strandedProfile = (over: Record<string, any> = {}): any => ({
  id: "user-1",
  auth_completed: false,
  signup_step: 1,
  name: "Rima",
  store_username: "rima",
  seller_type: null,
  ...over,
});

beforeEach(() => {
  sb.__reset();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("healOnboardingFlags — when it heals", () => {
  it("backfills a confirmed email user stuck at step 1", async () => {
    // The bug this exists for: the resolver sends them into signup on every
    // launch, and signUp can't re-run for an account that already exists.
    const healed = await healOnboardingFlags(strandedProfile(), fakeUser());

    expect(healed).toMatchObject({
      auth_completed: true,
      signup_step: 6,
      seller_type: "closet",
    });
    expect(sb.from).toHaveBeenCalledWith("profiles");
    expect(sb.__lastBuilder("profiles")!.update).toHaveBeenCalledWith({
      auth_completed: true,
      signup_step: 6,
      seller_type: "closet",
    });
    expect(sb.__lastBuilder("profiles")!.eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("defaults a null seller_type to closet, never leaving it null", async () => {
    // Null reads as "no type set" and hides the seller section outright.
    const healed = await healOnboardingFlags(strandedProfile({ seller_type: null }), fakeUser());
    expect((healed as any).seller_type).toBe("closet");
  });

  it("preserves an existing seller_type", async () => {
    const healed = await healOnboardingFlags(
      strandedProfile({ seller_type: "store" }),
      fakeUser(),
    );
    expect((healed as any).seller_type).toBe("store");
  });

  it("returns a patched copy without mutating the input", async () => {
    const original = strandedProfile();
    const healed = await healOnboardingFlags(original, fakeUser());
    expect(original.auth_completed).toBe(false);
    expect((healed as any).auth_completed).toBe(true);
  });
});

describe("healOnboardingFlags — when it must not heal", () => {
  const expectNoWrite = () => expect(sb.from).not.toHaveBeenCalled();

  it("passes through a null profile or null user", async () => {
    await expect(healOnboardingFlags(null, fakeUser())).resolves.toBeNull();
    const p = strandedProfile();
    await expect(healOnboardingFlags(p, null)).resolves.toBe(p);
    expectNoWrite();
  });

  it("leaves an already-complete account alone", async () => {
    const p = strandedProfile({ auth_completed: true });
    await expect(healOnboardingFlags(p, fakeUser())).resolves.toBe(p);
    expectNoWrite();
  });

  it("skips OAuth users — they have their own profile-setup screen", async () => {
    // Healing a Google user would skip the screen that collects name + terms.
    const p = strandedProfile();
    await expect(
      healOnboardingFlags(p, fakeUser({ app_metadata: { provider: "google" } })),
    ).resolves.toBe(p);
    expectNoWrite();
  });

  it("skips an unconfirmed email — verification is the actual gate", async () => {
    const p = strandedProfile();
    await expect(
      healOnboardingFlags(p, fakeUser({ email_confirmed_at: null })),
    ).resolves.toBe(p);
    expectNoWrite();
  });

  it.each([
    ["no name", { name: null }],
    ["no store_username", { store_username: null }],
    ["an empty name", { name: "" }],
  ])("skips a profile with %s", async (_label, over) => {
    const p = strandedProfile(over);
    await expect(healOnboardingFlags(p, fakeUser())).resolves.toBe(p);
    expectNoWrite();
  });
});

describe("healOnboardingFlags — failure is never fatal", () => {
  it("returns the original profile when the update errors", async () => {
    sb.__setTableResult("profiles", {
      data: null,
      error: { message: "permission denied" },
    });

    const p = strandedProfile();
    const result = await healOnboardingFlags(p, fakeUser());
    expect(result).toBe(p);
    expect((result as any).auth_completed).toBe(false);
  });

  it("returns the original profile when the client throws", async () => {
    sb.from.mockImplementationOnce(() => {
      throw new Error("network down");
    });

    const p = strandedProfile();
    await expect(healOnboardingFlags(p, fakeUser())).resolves.toBe(p);
  });
});

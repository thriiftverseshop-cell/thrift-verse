import AsyncStorage from "@react-native-async-storage/async-storage";

import type { SupabaseMock } from "@/test-utils/supabase-mock";
import { fakeSession } from "@/test-utils/supabase-mock";

jest.mock("@/lib/supabase", () => {
  const { makeSupabase } = require("@/test-utils/supabase-mock");
  return { supabase: makeSupabase() };
});

import { supabase } from "@/lib/supabase";
import {
  enforceRememberMeOnLaunch,
  getSavedEmail,
  isRemembered,
  setRememberMe,
} from "../rememberMe";

const sb = supabase as unknown as SupabaseMock;

const REMEMBER_KEY = "@thriftverse:remember_me";
const EMAIL_KEY = "@thriftverse:saved_email";

/**
 * Make one AsyncStorage call reject.
 *
 * Deliberately NOT `jest.spyOn(...).mockRestore()`: AsyncStorage's own jest mock
 * is already a `jest.fn`, and `spyOn` hands back that same mock rather than
 * wrapping it — so `mockRestore` resets it and strips the in-memory storage
 * implementation for every test that follows. A one-shot rejection is consumed
 * by the call under test and leaves the mock intact.
 */
const failNextStorageCall = (method: "getItem" | "setItem") => {
  (AsyncStorage[method] as unknown as jest.Mock).mockRejectedValueOnce(
    new Error("disk full"),
  );
};

beforeEach(() => {
  sb.__reset();
});

describe("isRemembered", () => {
  it("treats a missing flag as remembered", async () => {
    // The upgrade rule: nobody who signed in before this shipped gets ejected.
    await expect(isRemembered()).resolves.toBe(true);
  });

  it("is false only on an explicit opt-out", async () => {
    await AsyncStorage.setItem(REMEMBER_KEY, "false");
    await expect(isRemembered()).resolves.toBe(false);

    await AsyncStorage.setItem(REMEMBER_KEY, "true");
    await expect(isRemembered()).resolves.toBe(true);
  });

  it("falls back to remembered when storage throws", async () => {
    // Unreadable storage must not eject a signed-in user.
    failNextStorageCall("getItem");
    await expect(isRemembered()).resolves.toBe(true);
  });
});

describe("setRememberMe", () => {
  it("opting in stores the flag and the email to prefill", async () => {
    await setRememberMe(true, "rima@example.com");
    await expect(AsyncStorage.getItem(REMEMBER_KEY)).resolves.toBe("true");
    await expect(getSavedEmail()).resolves.toBe("rima@example.com");
  });

  it("opting out drops the saved email", async () => {
    // A shared device shouldn't show the last person's address.
    await setRememberMe(true, "rima@example.com");
    await setRememberMe(false);
    await expect(AsyncStorage.getItem(REMEMBER_KEY)).resolves.toBe("false");
    await expect(getSavedEmail()).resolves.toBeNull();
  });

  it("opting in without an email keeps the flag but adds no address", async () => {
    await setRememberMe(true);
    await expect(AsyncStorage.getItem(REMEMBER_KEY)).resolves.toBe("true");
    await expect(AsyncStorage.getItem(EMAIL_KEY)).resolves.toBeNull();
  });

  it("never throws when storage fails — a preference must not fail a sign-in", async () => {
    failNextStorageCall("setItem");
    await expect(setRememberMe(true, "rima@example.com")).resolves.toBeUndefined();
  });
});

describe("enforceRememberMeOnLaunch", () => {
  it("does nothing when the user is remembered", async () => {
    sb.auth.getSession.mockResolvedValueOnce({
      data: { session: fakeSession() },
      error: null,
    });

    await expect(enforceRememberMeOnLaunch()).resolves.toBe(false);
    expect(sb.auth.signOut).not.toHaveBeenCalled();
  });

  it("signs out a stored session when the user opted out", async () => {
    await AsyncStorage.setItem(REMEMBER_KEY, "false");
    sb.auth.getSession.mockResolvedValueOnce({
      data: { session: fakeSession() },
      error: null,
    });

    await expect(enforceRememberMeOnLaunch()).resolves.toBe(true);
    expect(sb.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it("reports no change when opted out but no session exists", async () => {
    await AsyncStorage.setItem(REMEMBER_KEY, "false");
    sb.auth.getSession.mockResolvedValueOnce({
      data: { session: null },
      error: null,
    });

    await expect(enforceRememberMeOnLaunch()).resolves.toBe(false);
    expect(sb.auth.signOut).not.toHaveBeenCalled();
  });

  it("swallows a Supabase failure rather than blocking launch", async () => {
    await AsyncStorage.setItem(REMEMBER_KEY, "false");
    sb.auth.getSession.mockRejectedValueOnce(new Error("network down"));

    await expect(enforceRememberMeOnLaunch()).resolves.toBe(false);
  });
});

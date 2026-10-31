jest.mock("@/lib/supabase", () => {
  const { makeSupabase } = require("@/test-utils/supabase-mock");
  return { supabase: makeSupabase() };
});

import type { SupabaseMock } from "@/test-utils/supabase-mock";
import { supabase } from "@/lib/supabase";
import { explainSignInError, SIGN_IN_MESSAGES } from "../signInError";

const sb = supabase as unknown as SupabaseMock;

// What Supabase actually returns for an unknown email, a wrong password and a
// Google-only account alike (checked against the live project).
const INVALID = {
  code: "invalid_credentials",
  message: "Invalid login credentials",
  status: 400,
};

/** Answer the two lookups in order: check_email_exists, get_user_auth_method. */
function lookups(exists: boolean | null, method?: string) {
  sb.rpc.mockResolvedValueOnce({ data: exists, error: null });
  if (method !== undefined) {
    sb.rpc.mockResolvedValueOnce({ data: method, error: null });
  }
}

beforeEach(() => {
  sb.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("explainSignInError — invalid_credentials, told apart", () => {
  it("says there is no account when the email isn't registered", async () => {
    lookups(false);
    await expect(
      explainSignInError("nobody@example.com", INVALID),
    ).resolves.toBe(SIGN_IN_MESSAGES.noAccount);
    // No point asking how a nonexistent account signs in.
    expect(sb.rpc).toHaveBeenCalledTimes(1);
  });

  it("says the password is wrong when the account exists", async () => {
    lookups(true, "email");
    await expect(explainSignInError("rima@example.com", INVALID)).resolves.toBe(
      SIGN_IN_MESSAGES.wrongPassword,
    );
  });

  it("points a Google account at the Google button", async () => {
    // Such an account has no password, so "incorrect password" would be a lie.
    lookups(true, "google");
    await expect(explainSignInError("rima@gmail.com", INVALID)).resolves.toBe(
      SIGN_IN_MESSAGES.googleAccount,
    );
  });

  it("treats an unknown auth method as a password account", async () => {
    lookups(true);
    sb.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    await expect(explainSignInError("rima@example.com", INVALID)).resolves.toBe(
      SIGN_IN_MESSAGES.wrongPassword,
    );
  });

  it("matches on the message when the code is missing", async () => {
    lookups(false);
    await expect(
      explainSignInError("nobody@example.com", {
        message: "Invalid login credentials",
      }),
    ).resolves.toBe(SIGN_IN_MESSAGES.noAccount);
  });

  it.each([
    ["the RPC is missing", { code: "PGRST202", message: "not found" }],
    ["the lookup is denied", { code: "42501", message: "permission denied" }],
  ])("stays neutral when %s", async (_why, error) => {
    // Neither answer can be trusted: don't send a real user to sign up, or tell
    // a stranger their password is wrong.
    sb.rpc.mockResolvedValueOnce({ data: null, error });
    await expect(explainSignInError("rima@example.com", INVALID)).resolves.toBe(
      SIGN_IN_MESSAGES.unknownCredentials,
    );
  });

  it("stays neutral when the lookup throws", async () => {
    sb.rpc.mockRejectedValueOnce(new Error("network down"));
    await expect(explainSignInError("rima@example.com", INVALID)).resolves.toBe(
      SIGN_IN_MESSAGES.unknownCredentials,
    );
  });
});

describe("explainSignInError — everything else", () => {
  it("reports rate limiting", async () => {
    await expect(
      explainSignInError("rima@example.com", {
        status: 429,
        code: "over_request_rate_limit",
        message: "Request rate limit reached",
      }),
    ).resolves.toBe(SIGN_IN_MESSAGES.tooManyAttempts);
  });

  it("reports a dropped connection", async () => {
    await expect(
      explainSignInError("rima@example.com", {
        message: "Network request failed",
      }),
    ).resolves.toBe(SIGN_IN_MESSAGES.offline);
    await expect(
      explainSignInError("rima@example.com", {
        message: "TypeError: Failed to fetch",
      }),
    ).resolves.toBe(SIGN_IN_MESSAGES.offline);
  });

  it("never surfaces a raw server message", async () => {
    await expect(
      explainSignInError("rima@example.com", {
        status: 500,
        message: "Database error querying schema",
      }),
    ).resolves.toBe(SIGN_IN_MESSAGES.fallback);
    expect(sb.rpc).not.toHaveBeenCalled();
  });
});

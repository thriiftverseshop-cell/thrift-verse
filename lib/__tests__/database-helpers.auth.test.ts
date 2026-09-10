jest.mock("@/lib/supabase", () => {
  const { makeSupabase } = require("@/test-utils/supabase-mock");
  return { supabase: makeSupabase() };
});

import type { SupabaseMock } from "@/test-utils/supabase-mock";
import { supabase } from "@/lib/supabase";
import { checkEmailExists, getUserAuthMethod } from "../database-helpers";

const sb = supabase as unknown as SupabaseMock;

beforeEach(() => {
  sb.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("checkEmailExists — the first gate in forgot-password", () => {
  it("normalises the address before the lookup", async () => {
    // The screen passes raw input; a capitalised or padded address must not
    // read as "no account found".
    await checkEmailExists("  RIMA@Example.COM ");
    expect(sb.rpc).toHaveBeenCalledWith("check_email_exists", {
      email_to_check: "rima@example.com",
    });
  });

  it("reports a hit and a miss", async () => {
    sb.rpc.mockResolvedValueOnce({ data: true, error: null });
    await expect(checkEmailExists("rima@example.com")).resolves.toEqual({
      exists: true,
    });

    sb.rpc.mockResolvedValueOnce({ data: false, error: null });
    await expect(checkEmailExists("nobody@example.com")).resolves.toEqual({
      exists: false,
    });
  });

  it("coerces a null result to false", async () => {
    sb.rpc.mockResolvedValueOnce({ data: null, error: null });
    await expect(checkEmailExists("rima@example.com")).resolves.toEqual({
      exists: false,
    });
  });

  it("FAILS OPEN when the RPC is missing (PGRST202)", async () => {
    // Deliberate: if the function was never deployed, better to let a real user
    // through to the code-send step than to tell them their account is gone.
    sb.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "PGRST202", message: "function not found" },
    });
    await expect(checkEmailExists("rima@example.com")).resolves.toEqual({
      exists: true,
      error: "Email check unavailable",
    });
  });

  it("fails closed on any other database error", async () => {
    sb.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    await expect(checkEmailExists("rima@example.com")).resolves.toEqual({
      exists: false,
      error: "permission denied",
    });
  });

  it("returns a generic message when the client throws", async () => {
    sb.rpc.mockRejectedValueOnce(new Error("network down"));
    await expect(checkEmailExists("rima@example.com")).resolves.toEqual({
      exists: false,
      error: "Failed to check email",
    });
  });
});

describe("getUserAuthMethod — decides whether to mail a code at all", () => {
  it("normalises the address before the lookup", async () => {
    await getUserAuthMethod("  RIMA@Example.COM ");
    expect(sb.rpc).toHaveBeenCalledWith("get_user_auth_method", {
      email_to_check: "rima@example.com",
    });
  });

  it("reports a Google account, so the screen can offer the provider instead", async () => {
    // A Google account has no password to reset; mailing a code sends the user
    // chasing a dead end.
    sb.rpc.mockResolvedValueOnce({ data: "google", error: null });
    await expect(getUserAuthMethod("rima@example.com")).resolves.toBe("google");
  });

  it("reports an email account", async () => {
    sb.rpc.mockResolvedValueOnce({ data: "email", error: null });
    await expect(getUserAuthMethod("rima@example.com")).resolves.toBe("email");
  });

  it("defaults an empty answer to email", async () => {
    sb.rpc.mockResolvedValueOnce({ data: null, error: null });
    await expect(getUserAuthMethod("rima@example.com")).resolves.toBe("email");
  });

  it.each([
    ["PGRST202", "the RPC is not deployed"],
    ["42703", "the SQL function references a missing column"],
  ])("assumes email when %s — %s", async (code) => {
    sb.rpc.mockResolvedValueOnce({ data: null, error: { code, message: "boom" } });
    await expect(getUserAuthMethod("rima@example.com")).resolves.toBe("email");
  });

  it("returns null on any other error, which the screen treats as non-Google", async () => {
    sb.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    await expect(getUserAuthMethod("rima@example.com")).resolves.toBeNull();

    sb.rpc.mockRejectedValueOnce(new Error("network down"));
    await expect(getUserAuthMethod("rima@example.com")).resolves.toBeNull();
  });
});

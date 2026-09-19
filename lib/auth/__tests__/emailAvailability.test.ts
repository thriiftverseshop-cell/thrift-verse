jest.mock("@/lib/supabase", () => {
  const { makeSupabase } = require("@/test-utils/supabase-mock");
  return { supabase: makeSupabase() };
});

import type { SupabaseMock } from "@/test-utils/supabase-mock";
import { supabase } from "@/lib/supabase";
import { isEmailTaken } from "../emailAvailability";

const sb = supabase as unknown as SupabaseMock;

beforeEach(() => {
  sb.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("isEmailTaken — the gate signUp() cannot be trusted to keep", () => {
  it("blocks an address that already has an account", async () => {
    sb.rpc.mockResolvedValueOnce({ data: true, error: null });
    await expect(isEmailTaken("himalayapaths@gmail.com")).resolves.toBe(true);
  });

  it("lets a fresh address through", async () => {
    sb.rpc.mockResolvedValueOnce({ data: false, error: null });
    await expect(isEmailTaken("nobody@example.com")).resolves.toBe(false);
  });

  it("fails open when the RPC is missing", async () => {
    // checkEmailExists answers "exists" WITH an error here, on purpose. Taking
    // that at face value would tell every new user their address is taken and
    // shut signup down completely, so the signUp() guard stays in charge.
    sb.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "PGRST202", message: "function not found" },
    });
    await expect(isEmailTaken("nobody@example.com")).resolves.toBe(false);
  });

  it("fails open when the lookup errors", async () => {
    sb.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "500", message: "network" },
    });
    await expect(isEmailTaken("nobody@example.com")).resolves.toBe(false);
  });
});

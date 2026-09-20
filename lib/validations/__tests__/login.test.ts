import { loginSchema } from "../login";

/** Collect every message yup raises, so one case can assert on one field. */
const errorsFor = async (input: any): Promise<string[]> => {
  try {
    await loginSchema.validate(input, { abortEarly: false });
    return [];
  } catch (e: any) {
    return e.errors ?? [];
  }
};

const valid = {
  email: "rima@example.com",
  password: "hunter22",
  rememberMe: true,
};

describe("loginSchema", () => {
  it("accepts a well-formed credential pair", async () => {
    await expect(loginSchema.validate(valid)).resolves.toMatchObject({
      email: "rima@example.com",
      password: "hunter22",
      rememberMe: true,
    });
  });

  it("normalises the email — trims and lowercases before it reaches Supabase", async () => {
    // Matters because Supabase treats the address as an identifier: a stray
    // space or capital would create a "wrong password" that is really a typo.
    const parsed = await loginSchema.validate({
      ...valid,
      email: "  RIMA@Example.COM  ",
    });
    expect(parsed.email).toBe("rima@example.com");
  });

  it("defaults rememberMe to false when omitted", async () => {
    const parsed = await loginSchema.validate({
      email: valid.email,
      password: valid.password,
    });
    expect(parsed.rememberMe).toBe(false);
  });

  it("rejects a malformed email", async () => {
    expect(await errorsFor({ ...valid, email: "rima@" })).toContain(
      "Please enter a valid email address",
    );
  });

  it("requires both fields", async () => {
    const errors = await errorsFor({});
    expect(errors).toContain("Email address is required");
    expect(errors).toContain("Password is required");
  });

  it("rejects a password under 6 characters", async () => {
    expect(await errorsFor({ ...valid, password: "12345" })).toContain(
      "Password must be at least 6 characters",
    );
  });

  it("accepts exactly 6 characters (boundary)", async () => {
    expect(await errorsFor({ ...valid, password: "123456" })).toEqual([]);
  });
});

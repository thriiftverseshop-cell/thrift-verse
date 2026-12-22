import { NEPAL_PHONE_MESSAGE, RESERVED_USERNAMES } from "../signup-step4";
import { userDetailsSchema } from "../signup-step1";

const errorsFor = async (input: any): Promise<string[]> => {
  try {
    await userDetailsSchema.validate(input, { abortEarly: false });
    return [];
  } catch (e: any) {
    return e.errors ?? [];
  }
};

const valid = {
  profileImage: "",
  name: "Rima Shrestha",
  username: "rima-thrift",
  email: "rima@example.com",
  phoneNumber: "9800000000",
  address: "",
  password: "hunter2222",
  confirmPassword: "hunter2222",
  acceptedTerms: true,
};

describe("userDetailsSchema — happy path", () => {
  it("accepts a complete, well-formed signup payload", async () => {
    await expect(userDetailsSchema.validate(valid)).resolves.toMatchObject({
      name: "Rima Shrestha",
      username: "rima-thrift",
      email: "rima@example.com",
    });
  });

  it("normalises username and email to lowercase", async () => {
    // The username becomes `store_username` — a real subdomain — so casing has
    // to be settled here, not at the database.
    const parsed = await userDetailsSchema.validate({
      ...valid,
      username: "  RIMA-Thrift ",
      email: "RIMA@Example.com",
    });
    expect(parsed.username).toBe("rima-thrift");
    expect(parsed.email).toBe("rima@example.com");
  });
});

describe("userDetailsSchema — username is a DNS label", () => {
  it.each([
    ["underscores", "rima_thrift"],
    ["dots", "rima.thrift"],
    ["a leading hyphen", "-rima"],
    ["a trailing hyphen", "rima-"],
    ["spaces in the middle", "rima thrift"],
    ["non-ascii", "रिमा"],
  ])("rejects %s", async (_label, username) => {
    expect(await errorsFor({ ...valid, username })).toEqual(
      expect.arrayContaining([expect.stringContaining("Username can only contain")]),
    );
  });

  it.each([["rima"], ["r1ma"], ["a-b-c"], ["abc"]])(
    "accepts the valid label %s",
    async (username) => {
      expect(await errorsFor({ ...valid, username })).toEqual([]);
    },
  );

  it("enforces the 3–63 character bounds", async () => {
    expect(await errorsFor({ ...valid, username: "ab" })).toContain(
      "Username must be at least 3 characters",
    );
    expect(await errorsFor({ ...valid, username: "a".repeat(64) })).toContain(
      "Username must be 63 characters or less",
    );
    // Boundaries themselves are fine.
    expect(await errorsFor({ ...valid, username: "abc" })).toEqual([]);
    expect(await errorsFor({ ...valid, username: "a".repeat(63) })).toEqual([]);
  });

  it("rejects every reserved subdomain, case-insensitively", async () => {
    for (const reserved of RESERVED_USERNAMES) {
      expect(await errorsFor({ ...valid, username: reserved })).toContain(
        "This username is reserved and cannot be used",
      );
    }
    // Casing must not be an escape hatch — the check runs after lowercasing.
    expect(await errorsFor({ ...valid, username: "ADMIN" })).toContain(
      "This username is reserved and cannot be used",
    );
  });
});

describe("userDetailsSchema — name", () => {
  it("allows letters, spaces, hyphens and apostrophes", async () => {
    expect(await errorsFor({ ...valid, name: "Anne-Marie O'Neil" })).toEqual([]);
  });

  it("rejects digits and symbols", async () => {
    expect(await errorsFor({ ...valid, name: "Rima 99" })).toContain(
      "Name can only contain letters, spaces, hyphens, and apostrophes",
    );
  });

  it("enforces the 2–50 character bounds", async () => {
    expect(await errorsFor({ ...valid, name: "R" })).toContain(
      "Name must be at least 2 characters",
    );
    expect(await errorsFor({ ...valid, name: "R".repeat(51) })).toContain(
      "Name must be less than 50 characters",
    );
  });
});

describe("userDetailsSchema — phone", () => {
  const message = NEPAL_PHONE_MESSAGE;

  it("requires exactly 10 digits, with no +977 prefix", async () => {
    // The prefix is display-only; storing it would break the WhatsApp deeplink.
    expect(await errorsFor({ ...valid, phoneNumber: "+9779800000000" })).toContain(message);
    expect(await errorsFor({ ...valid, phoneNumber: "98000000" })).toContain(message);
    expect(await errorsFor({ ...valid, phoneNumber: "98000000001" })).toContain(message);
    expect(await errorsFor({ ...valid, phoneNumber: "9800000000" })).toEqual([]);
  });

  it("only accepts Nepali mobiles starting 96, 97 or 98", async () => {
    for (const phone of ["5612345678", "6112345678", "9512345678", "0123456789"]) {
      expect(await errorsFor({ ...valid, phoneNumber: phone })).toContain(message);
    }
    for (const phone of ["9612345678", "9741234567", "9812345678"]) {
      expect(await errorsFor({ ...valid, phoneNumber: phone })).toEqual([]);
    }
  });
});

describe("userDetailsSchema — password and terms", () => {
  it("requires at least 8 characters", async () => {
    expect(await errorsFor({ ...valid, password: "hunter2", confirmPassword: "hunter2" }))
      .toContain("Password must be at least 8 characters");
  });

  it("rejects a mismatched confirmation", async () => {
    expect(
      await errorsFor({ ...valid, confirmPassword: "hunter2223" }),
    ).toContain("Passwords must match");
  });

  it("requires the terms checkbox to be ticked", async () => {
    expect(await errorsFor({ ...valid, acceptedTerms: false })).toContain(
      "You must accept the Terms & Conditions",
    );
  });
});

import {
  hasProfileChanges,
  profileFields,
  sanitizeInstagramHandle,
  sanitizeUsername,
  validateProfileFields,
} from "../profile-form";

// The old screen let you type underscores the validator then rejected, and
// stripped the hyphens it required. These pin the two agreeing.

const fields = (over: Partial<ReturnType<typeof profileFields>> = {}) => ({
  ...profileFields({ name: "Nikhil Pantha", store_username: "nikhil-thrift", phone_number: "9841052210" }),
  ...over,
});

describe("sanitizeUsername", () => {
  it("keeps what the rules allow and drops the rest", () => {
    expect(sanitizeUsername("Nikhil-Thrift")).toBe("nikhil-thrift");
    expect(sanitizeUsername("my_shop!.name")).toBe("myshopname");
  });
});

describe("sanitizeInstagramHandle", () => {
  it("drops the @ and anything Instagram doesn't allow", () => {
    expect(sanitizeInstagramHandle("@Rima.Thrift_99")).toBe("rima.thrift_99");
    expect(sanitizeInstagramHandle("rima thrift!")).toBe("rimathrift");
  });
});

describe("validateProfileFields", () => {
  it("accepts a valid profile", () => {
    expect(validateProfileFields(fields())).toEqual({ name: "", username: "", phone: "" });
  });

  it("rejects a short name, a bad username and a wrong-length phone", () => {
    const errors = validateProfileFields(fields({ name: "A", username: "-nope-", phoneNumber: "98410" }));
    expect(errors.name).toContain("at least 2");
    expect(errors.username).toContain("hyphens");
    expect(errors.phone).toContain("10 digits");
  });

  // Onboarding enforces both; the regex alone let "a" and "admin" through.
  it("rejects a too-short or reserved username", () => {
    expect(validateProfileFields(fields({ username: "ab" })).username).toContain("at least 3");
    expect(validateProfileFields(fields({ username: "admin" })).username).toContain("reserved");
  });
});

describe("profileFields / hasProfileChanges", () => {
  it("reads seller_data without losing unrelated keys", () => {
    const saved = profileFields({ name: "A", seller_data: { district: "Rupandehi", store_name: "Rima", payout: "keep" } });
    expect(saved.district).toBe("Rupandehi");
    expect(saved.storeName).toBe("Rima");
  });

  it("spots an edit in any field", () => {
    const saved = profileFields({ name: "A" });
    expect(hasProfileChanges(saved, saved)).toBe(false);
    expect(hasProfileChanges({ ...saved, bio: "new" }, saved)).toBe(true);
  });
});

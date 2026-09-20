import { offerCodeSummary, providerNote, referralCodeFor, verificationBadge } from "../storeSettingsModels";

describe("verificationBadge", () => {
  it("maps each status to its label and tone", () => {
    expect(verificationBadge("unverified")).toEqual({ label: "Not verified", tone: "neutral" });
    expect(verificationBadge("pending")).toEqual({ label: "Under review", tone: "warning" });
    expect(verificationBadge("approved")).toEqual({ label: "Verified", tone: "success" });
    expect(verificationBadge("rejected")).toEqual({ label: "Action needed", tone: "error" });
  });

  it("treats a missing status as not verified", () => {
    expect(verificationBadge(null).label).toBe("Not verified");
    expect(verificationBadge(undefined).label).toBe("Not verified");
  });
});

describe("providerNote", () => {
  it("names the sign-in provider", () => {
    expect(providerNote("google")).toBe("Via Google");
    expect(providerNote("apple")).toBe("Via Apple");
    expect(providerNote("github")).toBe("Via provider");
    expect(providerNote(null)).toBe("Via provider");
  });
});

describe("referralCodeFor", () => {
  it("uses the first six letters of the handle, in caps", () => {
    expect(referralCodeFor("vintagevault")).toBe("VINTAG24");
    expect(referralCodeFor("abc")).toBe("ABC24");
  });

  it("falls back to THRIFT24 without a handle", () => {
    expect(referralCodeFor(null)).toBe("THRIFT24");
    expect(referralCodeFor("")).toBe("THRIFT24");
  });
});

describe("offerCodeSummary", () => {
  it("shows the live code and its discount", () => {
    expect(offerCodeSummary({ code: "SAVE20", discountPercent: 20 })).toEqual({ code: "SAVE20", note: "20% off is live" });
  });

  it("invites creating one when there is none", () => {
    expect(offerCodeSummary(null)).toEqual({ code: null, note: "Tap to create an offer code" });
  });
});

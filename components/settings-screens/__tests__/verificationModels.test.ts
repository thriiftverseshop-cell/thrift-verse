import {
  documentsLocked,
  formatDay,
  idTypeLabel,
  linkLabel,
  maskPan,
  verificationHero,
  verificationSteps,
} from "../VerifyStoreScreen/verificationModels";

describe("verificationHero", () => {
  it("dates the pending copy and mentions products for stores", () => {
    const hero = verificationHero({ status: "pending", isStore: true, submittedAt: "2026-09-27T17:49:55Z", verifiedAt: null });
    expect(hero.badge).toBe("Under review");
    expect(hero.tone).toBe("warning");
    expect(hero.body).toContain("Sent Sep 27, 2026.");
    expect(hero.body).toContain("products go live");
  });

  it("drops the date when there isn't one", () => {
    const hero = verificationHero({ status: "approved", isStore: false, submittedAt: null, verifiedAt: null });
    expect(hero.title).toBe("You're verified");
    expect(hero.body.startsWith("Buyers see")).toBe(true);
  });

  it("covers rejected and unverified", () => {
    expect(verificationHero({ status: "rejected", isStore: true, submittedAt: null, verifiedAt: null }).tone).toBe("error");
    expect(verificationHero({ status: "unverified", isStore: true, submittedAt: null, verifiedAt: null }).title).toBe(
      "Finish verifying your store",
    );
  });
});

describe("verificationSteps", () => {
  it("has no strip before anything is sent", () => {
    expect(verificationSteps("unverified")).toBeNull();
  });

  it("marks review in progress, and everything done once approved", () => {
    expect(verificationSteps("pending")?.current).toBe(1);
    expect(verificationSteps("approved")?.current).toBe(3);
    expect(verificationSteps("rejected")?.steps[1]).toBe("Changes");
  });
});

describe("formatters", () => {
  it("formats a day and rejects junk", () => {
    expect(formatDay("2026-01-05T10:00:00Z")).toBe("Jan 5, 2026");
    expect(formatDay("not a date")).toBeNull();
    expect(formatDay(null)).toBeNull();
  });

  it("names the ID type", () => {
    expect(idTypeLabel("national_id")).toBe("National ID card");
    expect(idTypeLabel("driving")).toBeNull();
  });

  it("masks all but the last three PAN characters", () => {
    expect(maskPan("601234789")).toBe("•••• 789");
    expect(maskPan("12")).toBe("12");
    expect(maskPan("  ")).toBeNull();
  });

  it("shortens a social link", () => {
    expect(linkLabel("https://www.instagram.com/vintagevault/")).toBe("instagram.com/vintagevault");
    expect(linkLabel("")).toBeNull();
  });
});

describe("documentsLocked", () => {
  it("locks documents only once approved", () => {
    expect(documentsLocked("approved")).toBe(true);
    expect(documentsLocked("pending")).toBe(false);
    expect(documentsLocked("rejected")).toBe(false);
    expect(documentsLocked("unverified")).toBe(false);
  });
});

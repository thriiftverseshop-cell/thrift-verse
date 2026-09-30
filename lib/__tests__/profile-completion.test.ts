import { getProfileCompletion, missingStepsLine } from "../profile-completion";

const FULL = {
  name: "Rima Shrestha",
  store_username: "rima-thrift",
  profile_image: "profiles/rima.jpg",
  bio: "Vintage denim, mostly.",
  address: "Tilottama-3, Drivertole",
  phone_number: "9841052210",
  seller_data: { district: "Rupandehi" },
};

describe("getProfileCompletion", () => {
  it("is complete when every Edit profile field is filled", () => {
    const completion = getProfileCompletion(FULL);
    expect(completion.isComplete).toBe(true);
    expect(completion.percent).toBe(100);
    expect(completion.missing).toEqual([]);
  });

  it("counts a fresh signup's name and username, nothing else", () => {
    const completion = getProfileCompletion({ name: "Rima", store_username: "rima" });
    expect(completion.doneCount).toBe(2);
    expect(completion.total).toBe(7);
    expect(completion.percent).toBe(28);
    expect(completion.missing.map((step) => step.key)).toEqual(["photo", "bio", "phone", "district", "address"]);
  });

  it("treats whitespace as empty", () => {
    const completion = getProfileCompletion({ ...FULL, bio: "   " });
    expect(completion.isComplete).toBe(false);
    expect(completion.missing.map((step) => step.key)).toEqual(["bio"]);
  });

  it("never rounds an unfinished profile up to 100%", () => {
    expect(getProfileCompletion({ ...FULL, address: null }).percent).toBe(85);
  });

  it("handles a missing profile", () => {
    const completion = getProfileCompletion(null);
    expect(completion.doneCount).toBe(0);
    expect(completion.percent).toBe(0);
    expect(completion.isComplete).toBe(false);
  });
});

describe("missingStepsLine", () => {
  const missing = (keys: string[]) =>
    getProfileCompletion(FULL).steps.map((step) => ({ ...step, done: !keys.includes(step.key) })).filter((step) => !step.done);

  it("names up to three fields", () => {
    expect(missingStepsLine(missing(["photo"]))).toBe("Add your photo.");
    expect(missingStepsLine(missing(["photo", "bio"]))).toBe("Add your photo and bio.");
    expect(missingStepsLine(missing(["photo", "bio", "phone"]))).toBe("Add your photo, bio and phone number.");
  });

  it("counts the rest past three", () => {
    expect(missingStepsLine(missing(["photo", "bio", "phone", "district", "address"]))).toBe(
      "Add your photo, bio, phone number and 2 more.",
    );
  });
});

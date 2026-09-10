import { maskEmail } from "../mask-email";

describe("maskEmail", () => {
  it("keeps the first two characters and the whole domain", () => {
    expect(maskEmail("rima@gmail.com")).toBe("ri••@gmail.com");
  });

  it("caps the mask at six bullets, so a long address doesn't leak its length", () => {
    expect(maskEmail("nikhilpantha207@gmail.com")).toBe("ni••••••@gmail.com");
  });

  it("leaves a local part of two characters or fewer untouched", () => {
    // Nothing to hide — masking would reveal the same thing while looking broken.
    expect(maskEmail("ab@x.com")).toBe("ab@x.com");
    expect(maskEmail("a@x.com")).toBe("a@x.com");
  });

  it("masks a three-character local part with a single bullet", () => {
    expect(maskEmail("abc@x.com")).toBe("ab•@x.com");
  });

  it("returns a string without an @ unchanged rather than throwing", () => {
    // The verification screen renders whatever it is handed; a crash there
    // would strand the user mid-signup.
    expect(maskEmail("not-an-email")).toBe("not-an-email");
    expect(maskEmail("")).toBe("");
  });

  it("preserves subdomains and plus-addressing in the visible half", () => {
    expect(maskEmail("rima+thrift@mail.co.uk")).toBe("ri••••••@mail.co.uk");
  });
});

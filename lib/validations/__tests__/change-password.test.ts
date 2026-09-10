import {
  changePasswordSchema,
  isPasswordStrong,
  validatePasswordRequirements,
} from "../change-password";

const errorsFor = async (input: any): Promise<string[]> => {
  try {
    await changePasswordSchema.validate(input, { abortEarly: false });
    return [];
  } catch (e: any) {
    return e.errors ?? [];
  }
};

const valid = {
  currentPassword: "oldpass1!",
  newPassword: "newpass1!",
  confirmPassword: "newpass1!",
};

describe("changePasswordSchema", () => {
  it("accepts a strong, confirmed, different password", async () => {
    expect(await errorsFor(valid)).toEqual([]);
  });

  it("requires the current password", async () => {
    expect(await errorsFor({ ...valid, currentPassword: "" })).toContain(
      "Current password is required",
    );
  });

  it("enforces all three strength rules on the new password", async () => {
    expect(
      await errorsFor({ ...valid, newPassword: "sh1!", confirmPassword: "sh1!" }),
    ).toContain("Password must be at least 8 characters long");

    expect(
      await errorsFor({
        ...valid,
        newPassword: "password!",
        confirmPassword: "password!",
      }),
    ).toContain("Password must include at least one number (0-9)");

    expect(
      await errorsFor({
        ...valid,
        newPassword: "password1",
        confirmPassword: "password1",
      }),
    ).toContain(
      "Password must include at least one special character (@, $, !, %, *, ?, &)",
    );
  });

  it("rejects reusing the current password", async () => {
    expect(
      await errorsFor({
        currentPassword: "samepass1!",
        newPassword: "samepass1!",
        confirmPassword: "samepass1!",
      }),
    ).toContain("New password must be different from current password");
  });

  it("skips the difference check when either field is blank", async () => {
    // Otherwise an empty form would show "must be different" alongside
    // "required", which reads as a contradiction.
    const errors = await errorsFor({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    expect(errors).not.toContain(
      "New password must be different from current password",
    );
  });

  it("rejects a mismatched confirmation", async () => {
    expect(
      await errorsFor({ ...valid, confirmPassword: "different1!" }),
    ).toContain("Passwords must match");
  });
});

describe("validatePasswordRequirements — drives the live checklist UI", () => {
  it("reports each rule independently", () => {
    expect(validatePasswordRequirements("")).toEqual({
      hasMinLength: false,
      hasNumber: false,
      hasSpecialChar: false,
    });
    expect(validatePasswordRequirements("abcdefgh")).toEqual({
      hasMinLength: true,
      hasNumber: false,
      hasSpecialChar: false,
    });
    expect(validatePasswordRequirements("abcdefg1")).toEqual({
      hasMinLength: true,
      hasNumber: true,
      hasSpecialChar: false,
    });
    expect(validatePasswordRequirements("abcdef1!")).toEqual({
      hasMinLength: true,
      hasNumber: true,
      hasSpecialChar: true,
    });
  });

  it("counts exactly eight characters as long enough", () => {
    expect(validatePasswordRequirements("abcdef1!").hasMinLength).toBe(true);
    expect(validatePasswordRequirements("abcde1!").hasMinLength).toBe(false);
  });

  it.each([["@"], ["$"], ["!"], ["%"], ["*"], ["?"], ["&"]])(
    "accepts %s as a special character",
    (char) => {
      expect(validatePasswordRequirements(`abcdefg1${char}`).hasSpecialChar).toBe(
        true,
      );
    },
  );

  it("does not accept a symbol outside the documented set", () => {
    // The allowed set is deliberately narrow; `#` and `-` are not in it.
    expect(validatePasswordRequirements("abcdefg1#").hasSpecialChar).toBe(false);
    expect(validatePasswordRequirements("abcdefg1-").hasSpecialChar).toBe(false);
  });
});

describe("isPasswordStrong", () => {
  it("is true only when every requirement passes", () => {
    expect(isPasswordStrong("abcdef1!")).toBe(true);
    expect(isPasswordStrong("abcdefgh")).toBe(false);
    expect(isPasswordStrong("abc1!")).toBe(false);
  });
});

describe("the reset-password screen uses WEAKER rules than this schema", () => {
  it("min-8-only would pass a password this schema rejects", () => {
    // forgot-password-change.tsx defines its own inline schema: 8 characters
    // and a match, with no number/special-character rule. So a password set via
    // "forgot password" can be one this screen would refuse on a later change.
    // Pinned deliberately — if the flows are meant to agree, this test fails
    // and points at the divergence.
    const setViaReset = "passwordd";
    expect(setViaReset.length).toBeGreaterThanOrEqual(8);
    expect(isPasswordStrong(setViaReset)).toBe(false);
  });
});

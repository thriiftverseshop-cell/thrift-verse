import * as yup from "yup";
import {
  DNS_LABEL_REGEX,
  NEPAL_PHONE_REGEX,
  RESERVED_USERNAMES,
} from "./signup-step4";

/**
 * Open Store validation — the store-owner signup.
 *
 * The username and phone rules are imported rather than restated: the username
 * becomes a real subdomain, and two copies of that rule would eventually
 * disagree about what a valid store link is.
 */

// ---------------------------------------------------------------- step 1/5
export const openStoreCreateSchema = yup.object({
  // Local file URI until the account exists; uploaded after verification.
  storeLogo: yup.string().trim().default(""),

  storeName: yup
    .string()
    .trim()
    .min(2, "Store name must be at least 2 characters")
    .max(100, "Store name must be less than 100 characters")
    .required("Give your store a name"),

  username: yup
    .string()
    .trim()
    .lowercase()
    .min(3, "Store username must be at least 3 characters")
    .max(63, "Store username must be 63 characters or less")
    .matches(
      DNS_LABEL_REGEX,
      "Use lowercase letters, numbers and hyphens only — no spaces, dots or underscores, and it can't start or end with a hyphen.",
    )
    .test(
      "not-reserved",
      "That username is reserved — try another",
      (value) => !RESERVED_USERNAMES.has(value ?? ""),
    )
    .required("Choose your store username"),

  email: yup
    .string()
    .trim()
    .lowercase()
    .email("Please enter a valid email address")
    .required("Email is required"),

  phoneNumber: yup
    .string()
    .trim()
    .matches(NEPAL_PHONE_REGEX, "Phone number must be exactly 10 digits")
    .required("Phone number is required"),

  password: yup
    .string()
    .min(8, "Password must be at least 8 characters")
    .required("Password is required"),

  confirmPassword: yup
    .string()
    .oneOf([yup.ref("password")], "Passwords must match")
    .required("Please confirm your password"),

  acceptedTerms: yup
    .boolean()
    .oneOf([true], "You must accept the Terms and Privacy Policy")
    .required("You must accept the Terms and Privacy Policy"),
});

export type OpenStoreCreateForm = yup.InferType<typeof openStoreCreateSchema>;

// ---------------------------------------------------------------- step 3/5
/** Instagram/TikTok handles: the same character set both platforms allow. */
const SOCIAL_HANDLE_REGEX = /^[a-zA-Z0-9._-]*$/;

export const openStorePresenceSchema = yup.object({
  // Collected on step 1, so a new store arrives with it prefilled and the field
  // hidden. Old stores from the legacy signup often have none.
  storeName: yup
    .string()
    .trim()
    .min(2, "Store name must be at least 2 characters")
    .max(100, "Store name must be less than 100 characters")
    .required("Give your store a name"),

  bio: yup
    .string()
    .trim()
    .min(10, "Tell buyers a little more — at least 10 characters")
    .max(500, "Bio must be less than 500 characters")
    .required("Add a short bio"),

  district: yup.string().trim().required("Please select your district"),

  address: yup
    .string()
    .trim()
    .min(5, "Address must be at least 5 characters")
    .max(255, "Address must be less than 255 characters")
    .required("Please enter your pickup address"),

  googleMapsLink: yup
    .string()
    .trim()
    .url("Paste a full link, starting with https://")
    .optional()
    .nullable()
    // yup's url() rejects "" — treat an untouched optional field as absent.
    .transform((value) => (value === "" ? undefined : value)),

  secondaryPhone: yup
    .string()
    .trim()
    .matches(NEPAL_PHONE_REGEX, {
      message: "Phone number must be exactly 10 digits",
      excludeEmptyString: true,
    })
    .optional()
    .nullable(),

  instagramHandle: yup
    .string()
    .trim()
    .lowercase()
    .matches(SOCIAL_HANDLE_REGEX, "Use letters, numbers, dots, underscores or hyphens")
    .optional()
    .nullable(),

  tiktokHandle: yup
    .string()
    .trim()
    .lowercase()
    .matches(SOCIAL_HANDLE_REGEX, "Use letters, numbers, dots, underscores or hyphens")
    .optional()
    .nullable(),

  whatsappNumber: yup
    .string()
    .trim()
    .matches(NEPAL_PHONE_REGEX, {
      message: "Phone number must be exactly 10 digits",
      excludeEmptyString: true,
    })
    .optional()
    .nullable(),
});

export type OpenStorePresenceForm = yup.InferType<
  typeof openStorePresenceSchema
>;

// ---------------------------------------------------------------- step 4/5
export const openStorePayoutSchema = yup.object({
  paymentUsername: yup
    .string()
    .trim()
    .min(3, "eSewa ID must be at least 3 characters")
    .max(100, "eSewa ID must be less than 100 characters")
    .required("eSewa ID is required"),
});

export type OpenStorePayoutForm = yup.InferType<typeof openStorePayoutSchema>;

// ---------------------------------------------------------------- step 5/5
export const openStoreVerificationSchema = yup.object({
  registrationNumber: yup
    .string()
    .trim()
    .min(5, "Enter your full registration number")
    .max(50, "Registration number must be less than 50 characters")
    .required("Registration number is required"),
});

export type OpenStoreVerificationForm = yup.InferType<
  typeof openStoreVerificationSchema
>;

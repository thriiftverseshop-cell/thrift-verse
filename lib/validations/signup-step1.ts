import * as yup from "yup";

import {
  DNS_LABEL_REGEX,
  NEPAL_PHONE_MESSAGE,
  NEPAL_PHONE_REGEX,
  RESERVED_USERNAMES,
} from "./signup-step4";

/**
 * Validation schema for Step 1: User Details
 * Fields: profileImage (optional), name, username, phoneNumber, email,
 * password, confirmPassword, acceptedTerms.
 *
 * `username` shares step 4's DNS-label rules and reserved list — it becomes the
 * profile's `store_username`, i.e. a subdomain, so the constraints are the same
 * wherever it is collected.
 */
export const userDetailsSchema = yup.object({
  // Optional — a local file URI at this point, uploaded once the account
  // exists. Empty string when the user skips it.
  profileImage: yup.string().trim().default(""),

  name: yup
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name must be less than 50 characters")
    .matches(
      /^[a-zA-Z\s'-]+$/,
      "Name can only contain letters, spaces, hyphens, and apostrophes",
    )
    .required("Name is required"),

  username: yup
    .string()
    .trim()
    .lowercase()
    .min(3, "Username must be at least 3 characters")
    .max(63, "Username must be 63 characters or less")
    .matches(
      DNS_LABEL_REGEX,
      "Username can only contain lowercase letters, numbers, and hyphens — no underscores, dots, or special characters. It cannot start or end with a hyphen.",
    )
    .test(
      "not-reserved",
      "This username is reserved and cannot be used",
      (value) => !RESERVED_USERNAMES.has(value ?? ""),
    )
    .required("Username is required"),

  email: yup
    .string()
    .trim()
    .lowercase()
    .email("Please enter a valid email address")
    .required("Email is required"),

  // WhatsApp number — collected for every account (buyers included) so sellers
  // and support can reach the user about orders. Stored as 10 digits; the +977
  // prefix is display-only, matching step 4.
  phoneNumber: yup
    .string()
    .trim()
    .matches(NEPAL_PHONE_REGEX, NEPAL_PHONE_MESSAGE)
    .required("Phone number is required"),

  address: yup.string().trim().default(""),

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
    .oneOf([true], "You must accept the Terms & Conditions")
    .required("You must accept the Terms & Conditions"),
});

// TypeScript type from schema
export type UserDetailsFormData = yup.InferType<typeof userDetailsSchema>;

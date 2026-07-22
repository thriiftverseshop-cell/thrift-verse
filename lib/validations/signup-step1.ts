import * as yup from "yup";

import { NEPAL_PHONE_REGEX } from "./signup-step4";

/**
 * Validation schema for Step 1: User Details
 * Fields: name, email, phoneNumber, address, password, confirmPassword
 * (username is collected in step 4)
 */
export const userDetailsSchema = yup.object({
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
    .matches(NEPAL_PHONE_REGEX, "Phone number must be exactly 10 digits")
    .required("Phone number is required"),

  address: yup.string().trim().default(""),

  password: yup
    .string()
    .min(6, "Password must be at least 6 characters")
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

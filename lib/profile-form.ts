/** The profile edit form's shape, defaults and rules. No React, no network. */

import { DNS_LABEL_REGEX, NEPAL_PHONE_MESSAGE, NEPAL_PHONE_REGEX, RESERVED_USERNAMES } from "@/lib/validations/signup-step4";

// Limits match the onboarding schema (signup-step4), so a profile saved here
// is one onboarding would also accept.
export const BIO_MAX = 500;
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 63;
export const STORE_NAME_MAX = 100;
export const ADDRESS_MAX = 255;

export interface ProfileFields {
  imageUri: string | null;
  storeImageUri: string | null;
  name: string;
  username: string;
  bio: string;
  storeName: string;
  instagramHandle: string;
  district: string;
  address: string;
  phoneNumber: string;
}

export interface ProfileFieldErrors {
  name: string;
  username: string;
  phone: string;
}

export const EMPTY_PROFILE_FIELDS: ProfileFields = {
  imageUri: null,
  storeImageUri: null,
  name: "",
  username: "",
  bio: "",
  storeName: "",
  instagramHandle: "",
  district: "",
  address: "",
  phoneNumber: "",
};

/** The form as it is currently saved — also what "unsaved changes" compares against. */
export function profileFields(profile: any): ProfileFields {
  const sellerData = profile?.seller_data ?? {};
  return {
    imageUri: profile?.profile_image ?? null,
    storeImageUri: sellerData.store_image ?? null,
    name: profile?.name ?? "",
    username: profile?.store_username ?? "",
    bio: profile?.bio ?? "",
    storeName: sellerData.store_name ?? "",
    instagramHandle: sellerData.instagram_handle ?? "",
    district: sellerData.district ?? "",
    address: profile?.address ?? "",
    phoneNumber: profile?.phone_number ?? "",
  };
}

export function hasProfileChanges(fields: ProfileFields, saved: ProfileFields): boolean {
  return (Object.keys(saved) as (keyof ProfileFields)[]).some((key) => fields[key] !== saved[key]);
}

/** Empty strings mean the field is fine. */
export function validateProfileFields(fields: ProfileFields): ProfileFieldErrors {
  return {
    name: fields.name.trim().length < 2 ? "Name must be at least 2 characters." : "",
    username: usernameError(fields.username.trim().toLowerCase()),
    phone: NEPAL_PHONE_REGEX.test(fields.phoneNumber.trim()) ? "" : `${NEPAL_PHONE_MESSAGE}.`,
  };
}

// The regex alone accepts a single character, so the length is checked first.
function usernameError(username: string): string {
  if (username.length < USERNAME_MIN) return `Username must be at least ${USERNAME_MIN} characters.`;
  if (!DNS_LABEL_REGEX.test(username)) return "3–63 characters: lowercase letters, numbers and hyphens.";
  if (RESERVED_USERNAMES.has(username)) return "That username is reserved — try another.";
  return "";
}

export function hasFieldErrors(errors: ProfileFieldErrors): boolean {
  return !!(errors.name || errors.username || errors.phone);
}

/** Keeps typing inside the rules: lowercase, letters/numbers/hyphens only. */
export function sanitizeUsername(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9-]/g, "");
}

/** Same for Instagram: the "@" is drawn by the field, so a typed one is dropped. */
export function sanitizeInstagramHandle(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9._-]/g, "");
}

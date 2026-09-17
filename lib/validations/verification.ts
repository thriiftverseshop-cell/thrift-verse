import * as yup from "yup";

/** What we ask for before verifying a closet or a store. */

export const ID_TYPE_OPTIONS = [
  { label: "Citizenship certificate", value: "citizenship" },
  { label: "Passport", value: "passport" },
  { label: "National ID card", value: "national_id" },
];

const socialMediaLink = yup
  .string()
  .trim()
  .min(4, "Enter a valid social media link")
  .max(200, "That link is too long")
  .required("Add your social media link");

const ownerIdType = yup
  .string()
  .oneOf(["citizenship", "passport", "national_id"], "Select an ID type")
  .required("Select which ID document you're sending");

const ownerIdImage = yup.string().required("A photo of your ID is required");

/** Closets: a link and a government ID. */
export const closetVerificationSchema = yup.object({ socialMediaLink, ownerIdType, ownerIdImage });

/** Stores: the same, plus the store's PAN. */
export const storeVerificationSchema = yup.object({
  socialMediaLink,
  ownerIdType,
  ownerIdImage,
  panNumber: yup.string().trim().min(3, "Enter a valid PAN number").max(30, "That PAN number is too long").required("Store PAN number is required"),
  panDocImage: yup.string().required("A photo of your PAN document is required"),
});

export type VerificationFormData = yup.InferType<typeof storeVerificationSchema>;

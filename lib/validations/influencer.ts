import * as yup from "yup";

/** What the applicant mostly posts about. Stored as the label text (080: niche). */
export const INFLUENCER_NICHES = [
  "Fashion & style",
  "Thrift & vintage",
  "Beauty & makeup",
  "Lifestyle",
  "Comedy & entertainment",
  "Other",
] as const;

export interface InfluencerFormData {
  instagramUrl: string;
  tiktokUrl: string;
  otherUrl: string;
  /** Digits only, as typed; converted to a number on submit. */
  followerCount: string;
  niche: string;
  about: string;
}

const link = yup.string().trim().max(200, "Keep the link under 200 characters.");

export const influencerSchema = yup
  .object({
    instagramUrl: link.default(""),
    tiktokUrl: link.default(""),
    otherUrl: link.default(""),
    followerCount: yup
      .string()
      .trim()
      .required("Enter your follower count.")
      .matches(/^\d{1,9}$/, "Numbers only, e.g. 12500."),
    niche: yup.string().required("Pick what you post about."),
    about: yup.string().trim().max(500, "Keep it under 500 characters.").default(""),
  })
  .test("one-link", "Add at least one social media link.", function (values) {
    if (values.instagramUrl || values.tiktokUrl || values.otherUrl) return true;
    return this.createError({ path: "instagramUrl", message: "Add at least one social media link." });
  });

import type { NoticeTone } from "@/components/_atomic/molecules";
import { formatCount } from "@/lib/format-count";
import type { InfluencerApplication } from "@/lib/types/database";
import type { InfluencerFormData } from "@/lib/validations/influencer";
import { formatDay } from "../VerifyStoreScreen/verificationModels";

/** What the card at the top of the Influencer screen says. */
export interface InfluencerNotice {
  tone: NoticeTone;
  title: string;
  lines: string[];
}

/** The status card for someone who has applied. Approved has its own badge, so null. */
export function influencerNotice(app: InfluencerApplication): InfluencerNotice | null {
  const sent = formatDay(app.submitted_at);
  switch (app.status) {
    case "pending":
      return {
        tone: "info",
        title: "Your application is being reviewed",
        lines: [sent ? `Sent ${sent}.` : "", "We'll send you a notification when it's checked. You can still edit it."],
      };
    case "rejected":
      return {
        tone: "warning",
        title: "Your application needs changes",
        lines: [app.rejection_reason ?? "", "Fix it and send it again — we'll take another look."],
      };
    case "revoked":
      return {
        tone: "warning",
        title: "Your influencer status was removed",
        lines: [app.rejection_reason ?? "", "If you think this is a mistake, contact support or apply again."],
      };
    default:
      return null;
  }
}

/** The answers as label/value rows, for the "What you sent" table. */
export function influencerFacts(app: InfluencerApplication): { label: string; value: string }[] {
  return [
    { label: "Instagram", value: app.instagram_url ?? "" },
    { label: "TikTok", value: app.tiktok_url ?? "" },
    { label: "Other link", value: app.other_url ?? "" },
    { label: "Followers", value: formatCount(app.follower_count) },
    { label: "Posts about", value: app.niche },
  ].filter((fact) => fact.value !== "");
}

/** The form, filled with what was sent last time (or empty). */
export function influencerFormDefaults(app: InfluencerApplication | null): InfluencerFormData {
  return {
    instagramUrl: app?.instagram_url ?? "",
    tiktokUrl: app?.tiktok_url ?? "",
    otherUrl: app?.other_url ?? "",
    followerCount: app ? String(app.follower_count) : "",
    niche: app?.niche ?? "",
    about: app?.about ?? "",
  };
}
